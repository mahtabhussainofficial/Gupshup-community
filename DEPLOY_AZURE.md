# Deploying Gupshup on Azure Container Apps

This is the deployment path the live site uses:

| Item | Value |
| --- | --- |
| Resource group | `gupshup-rg` |
| Container App | `gupshup` |
| Region | Central India |
| Public URL | <https://gupshup.blacktree-a2b26761.centralindia.azurecontainerapps.io/> |
| Image | `ghcr.io/mahtabhussainofficial/gupshup-community` |
| Database | Azure Database for PostgreSQL |

The app is a normal Docker container. Azure does not build from the Git repository; it
pulls an image from GitHub Container Registry (GHCR).

---

## Update the live site

### 1. Publish a new image

Push to `main`, or run **Actions → Publish Gupshup container → Run workflow** in GitHub.
The workflow builds the Dockerfile and publishes:

```text
ghcr.io/mahtabhussainofficial/gupshup-community:latest
ghcr.io/mahtabhussainofficial/gupshup-community:<full-commit-sha>
```

Wait for the run to finish successfully. Use the full commit SHA when deploying, not
`latest`, so you can tell exactly which version is live.

The first time an image is published, open the package under the GitHub account's
**Packages** page and set its visibility to **Public**. Azure pulls it anonymously.

### 2. Update the Container App

Open **Cloud Shell** (Bash) in the Azure Portal and run:

```bash
IMAGE_TAG="<full-commit-sha>"

az containerapp update \
  --name gupshup \
  --resource-group gupshup-rg \
  --image "ghcr.io/mahtabhussainofficial/gupshup-community:${IMAGE_TAG}"
```

Azure creates a new revision and moves traffic to it. The container runs
`alembic upgrade head` before starting Uvicorn, so database migrations are applied
automatically.

### 3. Verify

```bash
FQDN="$(az containerapp show \
  --name gupshup \
  --resource-group gupshup-rg \
  --query 'properties.configuration.ingress.fqdn' \
  --output tsv)"

curl -fsS "https://${FQDN}/health"
```

Expected response:

```json
{"status":"ok","database":"ok"}
```

Then open the site and hard-refresh with **Ctrl+Shift+R**.

If the new revision fails, roll back by pointing the app at the previous image tag:

```bash
az containerapp update \
  --name gupshup \
  --resource-group gupshup-rg \
  --image "ghcr.io/mahtabhussainofficial/gupshup-community:<previous-commit-sha>"
```

---

## Environment variables

Set these on the Container App. Secrets should use `secretref:` rather than plain values.

| Variable | Example / notes |
| --- | --- |
| `DATABASE_URL` | `postgresql://user:password@server.postgres.database.azure.com:5432/gupshup?sslmode=require` |
| `SECRET_KEY` | Long random value. Never reuse a development key. |
| `APP_BASE_URL` | Public HTTPS URL, used in password-reset links. |
| `ENVIRONMENT` | `production` |
| `EMAIL_BACKEND` | `smtp` for real password-reset email, otherwise `console`. |
| `EMAIL_FROM` | Sender address for reset emails. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_USE_TLS` | Required when email is enabled. |
| `MEDIA_DIR` | `/data/media` (the Dockerfile default). |
| `WEB_CONCURRENCY` | Optional. Default `1`. Raise only after checking CPU, memory, and database connections. |

Create secrets:

```bash
az containerapp secret set \
  --name gupshup \
  --resource-group gupshup-rg \
  --secrets \
    database-url="postgresql://..." \
    secret-key="$(python -c 'import secrets; print(secrets.token_hex(32))')"
```

Then reference them:

```bash
az containerapp update \
  --name gupshup \
  --resource-group gupshup-rg \
  --set-env-vars \
    DATABASE_URL=secretref:database-url \
    SECRET_KEY=secretref:secret-key \
    APP_BASE_URL=https://your-public-url \
    ENVIRONMENT=production
```

---

## First-time setup

These are the main steps if you are creating a new environment rather than updating the
existing one.

1. Create a resource group:

   ```bash
   az group create --name gupshup-rg --location centralindia
   ```

2. Create an Azure Database for PostgreSQL flexible server and a `gupshup` database.
   Allow Azure services to connect. Copy the connection string and append
   `?sslmode=require`.

3. Create a Container Apps environment:

   ```bash
   az containerapp env create \
     --name gupshup-env \
     --resource-group gupshup-rg \
     --location centralindia
   ```

4. Create the Container App:

   ```bash
   az containerapp create \
     --name gupshup \
     --resource-group gupshup-rg \
     --environment gupshup-env \
     --image ghcr.io/mahtabhussainofficial/gupshup-community:latest \
     --target-port 8000 \
     --ingress external \
     --min-replicas 1 \
     --max-replicas 1 \
     --env-vars \
       DATABASE_URL=secretref:database-url \
       SECRET_KEY=secretref:secret-key \
       APP_BASE_URL=https://your-public-url \
       ENVIRONMENT=production \
       MEDIA_DIR=/data/media
   ```

5. Set the database and secret values (see above), then check `/health`.

### Profile pictures and replicas

The app writes uploads to disk (`MEDIA_DIR`). A Container App's local disk is tied to the
revision, so uploads can disappear when a revision is replaced. For anything beyond a
single demo replica:

- mount an Azure Files share at `/data/media`, or
- move image storage to Azure Blob Storage.

Until then, keep `--max-replicas 1` and treat profile pictures as non-critical.

---

## Costs and cleanup

- Keep a budget alert in **Cost Management → Budgets**.
- PostgreSQL flexible server and Container Apps bill while they exist, even with little
  traffic.
- To remove everything:

  ```bash
  az group delete --name gupshup-rg --yes --no-wait
  ```

  This deletes the database as well. Export anything you need first.

---

## Troubleshooting

**The site still shows the old version.** Check that the workflow finished, that you used
the new commit SHA, and that the new revision is healthy. Hard-refresh the browser.

**The container cannot pull the image.** Make the GHCR package public, or configure a
registry credential on the Container App.

**The container starts and exits.** Check the revision logs:

```bash
az containerapp logs show \
  --name gupshup \
  --resource-group gupshup-rg \
  --follow
```

The usual causes are a wrong `DATABASE_URL`, a missing `SECRET_KEY`, or a database
firewall rule that does not allow Azure services.

**Migrations fail during startup.** Run them once from a machine that can reach the
database, or fix the failing migration before deploying again:

```bash
DATABASE_URL="postgresql://..." alembic upgrade head
```
