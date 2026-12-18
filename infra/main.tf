terraform {
  required_version = ">= 1.10, < 2.0"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.30.0"
    }
  }

  cloud {
    workspaces {
      name = "tagmoth"
    }
  }
}

variable "account_id" {
  type = string
  validation {
    condition     = can(regex("^[a-fA-F0-9]{32}$", var.account_id))
    error_message = "Use the 32-character Cloudflare account ID."
  }
}

resource "cloudflare_d1_database" "pages" {
  account_id = var.account_id
  name       = "tagmoth"
  read_replication = {
    mode = "disabled"
  }

  lifecycle {
    prevent_destroy = true
  }
}

# Wrangler publishes versions and binds each Worker to the same database.
resource "cloudflare_worker" "service" {
  for_each   = toset(["tagmoth", "tagmoth-pages"])
  account_id = var.account_id
  name       = each.key

  lifecycle {
    # Wrangler publishes the workers.dev routes with the first working versions.
    ignore_changes = [subdomain]
  }
}

output "database_id" {
  value = cloudflare_d1_database.pages.id
}
