# mongodb-restore

Restore MongoDB database from backuped file on Amazon S3 or Google Cloud Storage. You can set a custom S3 endpoint to use S3 based services like DigitalOcean Spaces instead of Amazon S3.

## Usage

### How to restore

```
Usage: restore [options]

Options:
  -V, --version                                                            output the version number
  --target-bucket-url <TARGET_BUCKET_URL> **MANDATORY**                    Target Bucket URL ([s3://...|gs://...]) (env: TARGET_BUCKET_URL)
  --aws-endpoint-url <AWS_ENDPOINT_URL>                                    URL to send the request to (env: AWS_ENDPOINT_URL)
  --aws-region <AWS_REGION>                                                AWS Region (env: AWS_REGION)
  --aws-access-key-id <AWS_ACCESS_KEY_ID>                                  Your IAM Access Key ID (env: AWS_ACCESS_KEY_ID)
  --aws-secret-access-key <AWS_SECRET_ACCESS_KEY>                          Your IAM Secret Access Key (env: AWS_SECRET_ACCESS_KEY)
  --aws-force-path-style                                                   Enable forcePathStyle. This option is deprecated (default: false, env: AWS_FORCE_PATH_STYLE)
  --gcp-endpoint-url <GCP_ENDPOINT_URL>                                    URL to send the request to (env: GCP_ENDPOINT_URL)
  --gcp-project-id <GCP_PROJECT_ID>                                        GCP Project ID (env: GCP_PROJECT_ID)
  --gcp-private-key <GCP_PRIVATE_KEY>                                      GCP Private Key (env: GCP_PRIVATE_KEY)
  --gcp-client-email <GCP_CLIENT_EMAIL>                                    GCP Client Email (env: GCP_CLIENT_EMAIL)
  --gcp-service-account-key-json-path <GCP_SERVICE_ACCOUNT_KEY_JSON_PATH>  JSON file path to your GCP Service Account Key (env: GCP_SERVICE_ACCOUNT_KEY_JSON_PATH)
  --restore-tool-options <OPTIONS_STRING>                                  pass options to restore tool exec (env: RESTORE_TOOL_OPTIONS)
  --mongodb-archive-format                                                 restore from a MongoDB archive format backup file (env: MONGODB_ARCHIVE_FORMAT)
  -h, --help                                                               display help for command

NOTICE:
  You can pass mongoDB options by set "--restore-tool-options". (ex. "--host db.example.com --username admin")
```

### Restoring a MongoDB archive format backup

`mongodb-backup` stores backups in MongoDB archive format (created with `mongodump --archive`).
To restore such a backup, add the `--mongodb-archive-format` flag:

```
restore \
  --target-bucket-url s3://my-bucket/backup-20240101-120000.zst \
  --mongodb-archive-format \
  --restore-tool-options "--uri mongodb://root:password@mongo/?authSource=admin"
```

Or with the environment variable:

```
MONGODB_ARCHIVE_FORMAT=true \
TARGET_BUCKET_URL=s3://my-bucket/backup-20240101-120000.zst \
RESTORE_TOOL_OPTIONS="--uri mongodb://root:password@mongo/?authSource=admin" \
restore
```

## Authentication

### Amazon S3 Authentication

You can authenticate with Amazon S3 using one of the following methods:

1. **Environment Variables**:
   - `AWS_REGION`: AWS Region
   - `AWS_ACCESS_KEY_ID`: Your IAM Access Key ID
   - `AWS_SECRET_ACCESS_KEY`: Your IAM Secret Access Key
   - `AWS_ENDPOINT_URL`: URL to send the request to (for S3-compatible services)
   - `AWS_FORCE_PATH_STYLE`: [**DEPRECATED**] Set to `true` to enable path-style addressing for S3 (required by some S3-compatible services such as MinIO)

2. **Command Line Options**:
   - `--aws-region`: AWS Region
   - `--aws-access-key-id`: Your IAM Access Key ID
   - `--aws-secret-access-key`: Your IAM Secret Access Key
   - `--aws-endpoint-url`: URL to send the request to (for S3-compatible services)
   - `--aws-force-path-style`: [**DEPRECATED**] Enable path-style addressing for S3 (required by some S3-compatible services such as MinIO)

3. **AWS STS with Web Identity Federation** (for Kubernetes environments):
   - `AWS_ROLE_ARN`: ARN of the role to assume
   - `AWS_WEB_IDENTITY_TOKEN_FILE`: Path to the web identity token file

The authentication process uses the AWS SDK's credential provider chain, which looks for credentials in the following order:
1. Environment variables
2. Shared credentials file (~/.aws/credentials)
3. ECS container credentials
4. EC2 instance profile credentials
5. Web Identity Token credentials

### Google Cloud Storage Authentication

You can authenticate with Google Cloud Storage using one of the following methods:

1. **Environment Variables**:
   - `GCP_PROJECT_ID`: GCP Project ID
   - `GCP_SERVICE_ACCOUNT_KEY_JSON_PATH`: JSON file path to your GCP Service Account Key
   - `GCP_CLIENT_EMAIL`: GCP Client Email
   - `GCP_PRIVATE_KEY`: GCP Private Key
   - `GCP_ENDPOINT_URL`: URL to send the request to for GCP
   - `GOOGLE_APPLICATION_CREDENTIALS`: Path to JSON credentials configuration file of Application Default Credentials(ADC) for your external identity

2. **Command Line Options**:
   - `--gcp-project-id`: GCP Project ID
   - `--gcp-service-account-key-json-path`: JSON file path to your GCP Service Account Key
   - `--gcp-client-email`: GCP Client Email
   - `--gcp-private-key`: GCP Private Key
   - `--gcp-endpoint-url`: URL to send the request to for GCP

**Important Note**: You can't use HMAC authentication to authenticate GCS. Use service account authentication instead by setting `GCP_SERVICE_ACCOUNT_KEY_JSON_PATH`, or `GCP_CLIENT_EMAIL` and `GCP_PRIVATE_KEY`.

# Migrate from [weseek/mongodb-awesome-backup](https://github.com/weseek/mongodb-awesome-backup)

Change the following environment variables.

| weseek/mongodb-awesome-backup | mongodb-restore |
| ----------------------------- | -------------- |
| `AWSCLI_ENDPOINT_OPT` | `AWS_ENDPOINT_URL` |
| `MONGODB_URI` | `RESTORE_TOOL_OPTIONS` |
| `MONGODB_HOST` | `RESTORE_TOOL_OPTIONS` |
| `MONGODB_DBNAME` | `RESTORE_TOOL_OPTIONS` |
| `MONGODB_USERNAME` | `RESTORE_TOOL_OPTIONS` |
| `MONGODB_PASSWORD` | `RESTORE_TOOL_OPTIONS` |
| `MONGODB_AUTHDB` | `RESTORE_TOOL_OPTIONS` |
| `AWSCLIOPT` | - **DISABLED** |
| `GCSCLIOPT` | - **DISABLED** |

**Note**: weseek/mongodb-awesome-backup always used S3 path-style addressing. mongodb-restore defaults to virtual-hosted-style addressing, so if you use a self-hosted S3-compatible endpoint (e.g. MinIO), set `AWS_FORCE_PATH_STYLE=true`.

### Set proper timezone

If you use weseek/mongodb-awesome-backup with docker image, note that the default timezone of the docker image is different.

- Default timezone of weseek/mongodb-awesome-backup is "Asia/Tokyo"
- Default timezone of awesome-mongodb-backup is not set

You can set the `TZ` environment variable to change timezone. (see. https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)

### Set proper `RESTORE_TOOL_OPTIONS`

awesome-mongodb-backup specifies all the information needed to restore the database data,
including the information to connect to the database, in `RESTORE_TOOL_OPTIONS`.

> **Important:** The value of `RESTORE_TOOL_OPTIONS` is currently interpreted by a shell. Wrap an argument which contains characters such as `&`, `;`, `|` or `$` (for example `--uri 'mongodb://...?a=1&b=2'`) in single quotes inside the value.

Below is an example of migration.

From weseek/mongodb-awesome-backup...

| Environment | Value |
| ----------------------------- | --- |
| `TARGET_BUCKET_URL` | s3://some-bucket-name/backup-20220611170158.gz |
| `MONGODB_URI` | mongodb+srv://root:password@mongo/db?ssl=false&authSource=admin |

To awesome-mongodb-backup...

| Environment | Value |
| ----------------------------- | --- |
| `TARGET_BUCKET_URL` | s3://some-bucket-name/backup-20220611170158.gz |
| `RESTORE_TOOL_OPTIONS` | --uri 'mongodb+srv://root:password@mongo/db?ssl=false&authSource=admin' |
