# CinePi5 Cloud Edition
Howard Rice Media

Cloud Edition adds a private AWS and Azure control console to the original Blueback Radio Headend. Run it on Windows, macOS, Linux or Raspberry Pi OS. The runtime uses Python 3.10+ and a browser. CinePi5's Pi camera installer and its private iPhone Sync service remain independently installable.

## Start locally

Install cloud dependencies:

```sh
python -m pip install -r requirements.txt
```

On Windows, double-click **Start-Windows.cmd** after installing Python and the dependencies, or run `py -3 server.py`. On macOS, Linux or Pi, use `python3 server.py`. Open <http://127.0.0.1:8090> and enter the **Operator key** printed in the server terminal. The Show Runner key opens headend controls without cloud administration. The local console can start without the cloud SDKs installed.

## Connect AWS

1. Give the host a workload IAM role or configure an AWS CLI profile. If the profile uses IAM Identity Center, run `aws sso login --profile PROFILE` as the same OS user that starts CinePi5.
2. Open **Cloud console → Add or update a connection**. Choose AWS and enter the bucket region and bucket name. Supply the AWS profile name if needed.
3. Save, select the connection and click **Test and browse**. An optional prefix narrows the listing. Select a file and destination key to upload it.

Use `s3:ListBucket` on the selected bucket and `s3:PutObject` on the intended object prefix for uploads. KMS-encrypted destinations may require key permissions. For inventory, grant only the selected actions, such as `lambda:ListFunctions`, `sqs:ListQueues`, `medialive:ListChannels` or `ec2:DescribeInstances`.

## Connect Azure

1. For a local workstation, run `az login` as the OS user starting CinePi5. For an Azure host, configure its managed identity. The server uses Azure DefaultAzureCredential. If using a managed identity, confirm no unintended developer or environment credentials take precedence.
2. Choose Azure and enter the storage account and Blob container names. Enter the subscription ID to enable inventory. The adapter targets the public Azure cloud.
3. Save, select the connection and click **Test and browse**.

Assign **Storage Blob Data Reader** for listing, or **Storage Blob Data Contributor** for uploads, scoped to the target container when possible. For inventory, grant **Reader** on the Azure resources the identity should see. The ARM inventory can surface resources across Azure services visible to that identity.

## Blueback Radio production

The original headend is included in this edition and shares one operator session with the cloud console. Open **Live production** for OBS Studio Mode, scene switching, audio, recording and streaming. Open **Cameras** for browser-local cameras and **Beacons** for node status and iBeacon configuration. Follow the [Blueback Headend guide](HEADEND.md) for device setup. Install [iPhone Sync](../iphone-sync/README.md) and add its receiver to OBS for iPhone feeds. Configure actual stream destinations in OBS.

## Access and limits

- The service binds to loopback by default. For remote access, use a private network or VPN and a rate-limited HTTPS reverse proxy. Set `BB_HTTPS=1` for HTTPS cookies. Keep the backend socket private. Set persistent, distinct `BB_ADMIN_KEY`, `BB_SHOW_RUNNER_KEY` and `BB_NODE_KEY` on the host. See the Headend guide for role details.
- The form stores connection names and provider identifiers locally in SQLite. It does not accept cloud keys. `BB_DB` can override the default database at `~/.cinepi5-cloud.sqlite3`. Use the same value when migrating an existing Blueback database.
- Storage previews show up to 50 objects. Filter by prefix when more results exist. Manual uploads accept up to 100 MiB and reject existing destination keys. Use a provider transfer tool for longer recordings.
- AWS service adapters are defined in `cloud.py`. Inventory is read-only. Operating additional services from the console requires a dedicated adapter with its own actions and permissions. Azure inventory is scoped to resources visible to the signed-in identity.
