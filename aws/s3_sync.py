import os
import boto3
from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
from dotenv import load_dotenv

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(ROOT_DIR, ".env"))


def upload_file_to_s3(local_path: str, s3_key: str) -> dict:
    bucket = os.getenv("S3_BUCKET_NAME", "smart-inventory-datasets")
    region = os.getenv("AWS_REGION", "ap-south-1")
    access_key = os.getenv("AWS_ACCESS_KEY_ID", "").strip()

    if not os.path.exists(local_path):
        raise FileNotFoundError(f"Local artifact missing: {local_path}")

    if not access_key:
        return {
            "mode": "LOCAL_DRY_RUN",
            "bucket": bucket,
            "region": region,
            "s3_uri": f"s3://{bucket}/{s3_key}",
            "note": "Configure AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env for live S3 upload.",
        }

    try:
        s3 = boto3.client("s3", region_name=region)
        s3.upload_file(local_path, bucket, s3_key)
        return {"mode": "LIVE_AWS_S3", "bucket": bucket, "s3_uri": f"s3://{bucket}/{s3_key}"}
    except (NoCredentialsError, BotoCoreError, ClientError) as exc:
        return {"mode": "ERROR", "detail": str(exc)}