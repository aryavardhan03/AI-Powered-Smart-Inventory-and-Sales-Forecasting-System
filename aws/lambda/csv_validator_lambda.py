import csv
import io
import json
import urllib.parse
import boto3

s3 = boto3.client("s3")
REQUIRED_SALES_HEADERS = {"transaction_id", "sale_date", "sku", "product_name", "category", "quantity", "unit_price"}


def lambda_handler(event, context):
    results = []
    for record in event.get("Records", []):
        bucket = record["s3"]["bucket"]["name"]
        key = urllib.parse.unquote_plus(record["s3"]["object"]["key"])
        if not key.lower().endswith(".csv"):
            continue

        obj = s3.get_object(Bucket=bucket, Key=key)
        content = obj["Body"].read().decode("utf-8")
        reader = csv.DictReader(io.StringIO(content))
        headers = {h.strip().lower() for h in (reader.fieldnames or [])}
        missing = sorted(REQUIRED_SALES_HEADERS - headers)
        rows = list(reader)

        results.append({
            "bucket": bucket,
            "key": key,
            "valid_schema": len(missing) == 0,
            "missing_columns": missing,
            "row_count": len(rows),
        })

    print("Lambda CSV Validation Summary:", json.dumps(results))
    return {"statusCode": 200, "body": json.dumps({"validated_files": results})}