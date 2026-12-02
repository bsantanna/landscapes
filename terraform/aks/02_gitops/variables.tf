variable "subscription_id" {
  description = "Azure subscription to deploy into"
  type        = string
}

variable "resource_group_name" {
  description = "Resource group of the AKS cluster managed by 01_aks"
  type        = string
  default     = "rg-landscapes"
}

variable "cluster_name" {
  description = "Name of the AKS cluster managed by 01_aks"
  type        = string
  default     = "aks-landscapes"
}

variable "flux_configuration_name" {
  description = "Name of the Flux configuration on the cluster"
  type        = string
  default     = "landscapes"
}

variable "flux_namespace" {
  description = "Namespace the Flux configuration objects are created in"
  type        = string
  default     = "flux-system"
}

variable "kustomization_name" {
  description = "Name of the Flux kustomization that applies the gitops path"
  type        = string
  default     = "apps"
}

variable "git_repository_url" {
  description = "HTTPS URL of the git repository Flux syncs from"
  type        = string
  default     = "https://github.com/bsantanna/landscapes"
}

variable "git_branch" {
  description = "Branch Flux tracks"
  type        = string
  default     = "main"
}

variable "gitops_path" {
  description = "Path within the repository containing the kustomize manifests"
  type        = string
  default     = "./gitops"
}

variable "cert_manager_email" {
  description = "Email for the Let's Encrypt ClusterIssuer; substituted into gitops manifests via Flux postBuild"
  type        = string
}

variable "vault_hostname" {
  description = "Public hostname for the Vault ingress (DNS must point at the traefik load balancer); substituted into gitops manifests via Flux postBuild"
  type        = string
}

variable "pg_image" {
  description = "PostgreSQL image with pgvector used by the CNPG clusters; substituted into gitops manifests via Flux postBuild"
  type        = string
  default     = "bsantanna/cloudnative-pg-vector:17.4"
}

variable "app_hostname" {
  description = "Public hostname for the app ingress (DNS must point at the traefik load balancer); substituted into gitops manifests via Flux postBuild"
  type        = string
}

variable "unseal_key_vault_name" {
  description = "Name of the Azure Key Vault holding the Vault auto-unseal key, managed by 01_aks; substituted into gitops manifests via Flux postBuild"
  type        = string
  default     = "kv-landscapes-unseal"
}

variable "unseal_key_name" {
  description = "Name of the RSA unseal key in the Key Vault, managed by 01_aks; substituted into gitops manifests via Flux postBuild"
  type        = string
  default     = "vault-unseal"
}

variable "github_user" {
  description = "Username for HTTPS git auth; any non-empty value works with a PAT"
  type        = string
  default     = "git"
}

variable "github_pat" {
  description = "GitHub fine-grained PAT with read-only Contents access to the repository. Supply via TF_VAR_github_pat or a local tfvars file; never commit it."
  type        = string
  sensitive   = true
}

variable "otel_metrics_endpoint" {
  description = "OTLP HTTP metrics endpoint of the Azure Monitor OTLP ingestion, from 01_aks output otel_metrics_endpoint; substituted into the collector HelmRelease"
  type        = string
}

variable "otel_collector_client_id" {
  description = "Client id of the OTel collector workload identity, from 01_aks output otel_collector_client_id; substituted into the collector HelmRelease"
  type        = string
}

variable "otel_apm_endpoint" {
  description = "Base URL of the Elastic APM server OTLP HTTP endpoint (traces, metrics, logs); substituted into the collector HelmRelease. The APM token is not injected here: 03_vault_config stores it in Vault and projects it to the collector as a K8s Secret env var."
  type        = string
}
