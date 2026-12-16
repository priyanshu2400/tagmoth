mock_provider "cloudflare" {}

run "shared_database_and_separate_origins" {
  command = plan
  variables {
    account_id = "0123456789abcdef0123456789abcdef"
  }
  assert {
    condition     = cloudflare_d1_database.pages.name == "tagmoth"
    error_message = "The production D1 binding must match the migration target."
  }
  assert {
    condition     = cloudflare_worker.service["tagmoth"].name != cloudflare_worker.service["tagmoth-pages"].name
    error_message = "The editor and the shared viewer need separate Worker origins."
  }
}
