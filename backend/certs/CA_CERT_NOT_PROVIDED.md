# TiDB CA certificate not included

No TiDB CA certificate was found in the uploaded project files or ZIP archives. Do not create a fake certificate and do not disable TLS verification as a workaround.

Download the CA certificate from the TiDB Cloud connection details for the target cluster, then save it in this folder as `ca.pem` (or update `TIDB_SSL_CA` in your local `.env`). Keep the real certificate out of public GitHub commits unless your organization's security policy explicitly permits it.
