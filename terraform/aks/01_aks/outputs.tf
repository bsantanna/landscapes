output "resource_group_name" {
  value = azurerm_resource_group.aks.name
}

output "cluster_name" {
  value = azurerm_kubernetes_cluster.this.name
}

output "unseal_key_vault_name" {
  value = azurerm_key_vault.vault_unseal.name
}

output "unseal_key_name" {
  value = azurerm_key_vault_key.vault_unseal.name
}

output "get_credentials_command" {
  description = "Run this to configure kubectl for the cluster"
  value       = "az aks get-credentials --resource-group ${azurerm_resource_group.aks.name} --name ${azurerm_kubernetes_cluster.this.name} --overwrite-existing"
}

output "oidc_issuer_url" {
  description = "Cluster OIDC issuer URL used by the OTel collector workload identity federation"
  value       = azurerm_kubernetes_cluster.this.oidc_issuer_url
}

output "otel_metrics_endpoint" {
  description = "OTLP HTTP metrics endpoint the collector exports to (feed to 02_gitops var otel_metrics_endpoint)"
  value       = local.otel_metrics_endpoint
}

output "otel_collector_client_id" {
  description = "Client id of the OTel collector workload identity (feed to 02_gitops var otel_collector_client_id)"
  value       = azurerm_user_assigned_identity.otel_collector.client_id
}

output "otel_tenant_id" {
  description = "Microsoft Entra tenant id used by the OTel collector workload identity"
  value       = data.azurerm_client_config.current.tenant_id
}
