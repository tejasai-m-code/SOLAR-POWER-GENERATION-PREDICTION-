# TiDB TLS CA certificate

`isrgrootx1.pem` is the CA certificate supplied with the project handoff. The TiDB driver is configured to verify the server certificate and hostname. If TiDB Cloud supplies a different/current CA bundle for this cluster, use that official bundle and update `TIDB_SSL_CA` accordingly.
