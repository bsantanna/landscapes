# Azure Monitor managed service for Prometheus ingestion for the OTel collector.
#
# The collector (deployed via gitops, see gitops/infrastructure/controllers/
# otel-collector.yaml) receives OTLP from the apps in-cluster and forwards
# metrics to the Azure Monitor Workspace (AMW) below. The DCR+DCE that accept
# the OTLP stream cannot be expressed by azurerm_monitoring_data_collection_rule
# (azurerm's `kind` only accepts Linux/Windows/AgentDirectToStore/
# WorkspaceTransforms, none of which is the OTLP kind), so they are created via
# Microsoft's OTLP ARM template (otlp_dcr.json) through
# azurerm_resource_group_template_deployment.

# Prometheus metrics store (the AMW is the managed-Prometheus data plane;
# queryable via PromQL/Grafana).
resource "azurerm_monitor_workspace" "otel" {
  name                = var.monitor_workspace_name
  resource_group_name = azurerm_resource_group.aks.name
  location            = azurerm_resource_group.aks.location
}

resource "azurerm_resource_group_template_deployment" "otlp" {
  name                = "otel-otlp-ingestion"
  resource_group_name = azurerm_resource_group.aks.name
  deployment_mode     = "Incremental"

  parameters_content = jsonencode({
    dataCollectionEndpointName      = { value = var.otlp_dce_name }
    dataCollectionRuleName          = { value = var.otlp_dcr_name }
    location                        = { value = azurerm_resource_group.aks.location }
    azureMonitorWorkspaceResourceId = { value = azurerm_monitor_workspace.otel.id }
  })

  template_content = file("${path.module}/otlp_dcr.json")
}

locals {
  otel_template_outputs = jsondecode(azurerm_resource_group_template_deployment.otlp.output_content)

  # Full OTLP HTTP metrics endpoint the collector writes to. The stream name
  # must match the DCR's Custom-Metrics-Otel stream (see otlp_dcr.json).
  otel_metrics_endpoint = format(
    "%s/datacollectionRules/%s/streams/Custom-Metrics-Otel/otlp/v1/metrics",
    local.otel_template_outputs["dceMetricsIngestionEndpoint"].value,
    local.otel_template_outputs["dcrImmutableId"].value,
  )
}

# Workload identity for the collector. The collector pod authenticates to Azure
# Monitor with this identity: its ServiceAccount is federated against the
# cluster OIDC issuer, and the projected ServiceAccount token is exchanged for
# an AAD token (via the OTel azure_auth extension). Azure Monitor only accepts
# an Entra/AD identity here — the Keycloak OIDC the apps use for user auth
# cannot issue Azure tokens.
resource "azurerm_user_assigned_identity" "otel_collector" {
  name                = var.otel_collector_identity_name
  resource_group_name = azurerm_resource_group.aks.name
  location            = azurerm_resource_group.aks.location
}

resource "azurerm_federated_identity_credential" "otel_collector" {
  name                = "otel-collector"
  resource_group_name = azurerm_resource_group.aks.name
  parent_id           = azurerm_user_assigned_identity.otel_collector.id

  # audience must match the projected token's audience, configured in the
  # collector's HelmRelease (extraVolumes/ProjectedServiceAccountToken).
  audience = ["api://AzureADTokenExchange"]

  issuer  = azurerm_kubernetes_cluster.this.oidc_issuer_url
  subject = "system:serviceaccount:${var.otel_collector_namespace}:${var.otel_collector_service_account}"
}

# Lets the collector identity write metrics into the OTLP DCR (which forwards
# them to the AMW).
resource "azurerm_role_assignment" "otel_collector_metrics_publisher" {
  scope                = local.otel_template_outputs["dataCollectionRuleId"].value
  role_definition_name = "Monitoring Metrics Publisher"
  principal_id         = azurerm_user_assigned_identity.otel_collector.principal_id
}
