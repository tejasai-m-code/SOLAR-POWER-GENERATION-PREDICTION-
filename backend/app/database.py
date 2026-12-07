"""TiDB connection and minimal, schema-preserving database helpers."""
from __future__ import annotations
import os
from pathlib import Path
from functools import lru_cache

class DatabaseConfigurationError(RuntimeError):
    pass

@lru_cache(maxsize=1)
def _pool():
    try:
        from mysql.connector.pooling import MySQLConnectionPool
    except ImportError as exc:
        raise DatabaseConfigurationError(
            "mysql-connector-python is not installed. Install backend/requirements.txt."
        ) from exc
    host=os.getenv("TIDB_HOST","").strip()
    user=os.getenv("TIDB_USER","").strip()
    password=os.getenv("TIDB_PASSWORD","")
    database=os.getenv("TIDB_DATABASE","solarizz_db").strip()
    if not all([host,user,password,database]):
        raise DatabaseConfigurationError(
            "TiDB is not configured. Set TIDB_HOST, TIDB_USER, TIDB_PASSWORD and TIDB_DATABASE in backend/.env."
        )
    port=int(os.getenv("TIDB_PORT","4000"))
    ca_value=os.getenv("TIDB_SSL_CA","certs/isrgrootx1.pem")
    ca_path=Path(ca_value)
    if not ca_path.is_absolute():
        ca_path=(Path(__file__).resolve().parents[1]/ca_path).resolve()
    if not ca_path.is_file():
        raise DatabaseConfigurationError(f"TiDB CA certificate file not found: {ca_path}")
    return MySQLConnectionPool(
        pool_name="solarizz_tidb_pool",
        pool_size=max(5, min(32, int(os.getenv("TIDB_POOL_SIZE","10")))),
        pool_reset_session=True,
        host=host, port=port, user=user, password=password, database=database,
        ssl_ca=str(ca_path), ssl_verify_cert=True, ssl_verify_identity=True,
        connection_timeout=10, autocommit=False,
    )

def get_connection():
    return _pool().get_connection()

def check_database():
    conn=get_connection()
    try:
        cur=conn.cursor()
        cur.execute("SELECT DATABASE(), VERSION()")
        row=cur.fetchone()
        cur.close()
        return {"database": row[0], "server_version": row[1]}
    finally:
        conn.close()

@lru_cache(maxsize=32)
def table_columns(table_name: str):
    allowed={"users","households","solar_systems","household_consumption",
             "rooftop_predictions","bill_estimates","alerts",
             "household_settings","solar_generation_readings","deviation_events"}
    if table_name not in allowed:
        raise ValueError("Unsupported table")
    conn=get_connection()
    try:
        cur=conn.cursor(dictionary=True)
        cur.execute(
            "SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, COLUMN_DEFAULT, EXTRA "
            "FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = %s "
            "ORDER BY ORDINAL_POSITION", (table_name,)
        )
        return cur.fetchall()
    finally:
        conn.close()
