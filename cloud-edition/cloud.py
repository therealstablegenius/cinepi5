"""Cloud operations selected from an explicit service catalog."""
import re
from contextlib import closing
from itertools import islice
from typing import NamedTuple


class AWSService(NamedTuple):
    client: str
    operation: str
    items: str
    name: str
    limit: tuple


AWS_SERVICES = {
    "lambda": AWSService("lambda", "list_functions", "Functions", "FunctionName", ("MaxItems", 25)),
    "sqs": AWSService("sqs", "list_queues", "QueueUrls", "", ("MaxResults", 25)),
    "medialive": AWSService("medialive", "list_channels", "Channels", "Name", ("MaxResults", 25)),
    "ec2": AWSService("ec2", "describe_instances", "Reservations", "", ("MaxResults", 25)),
}


def initialize(conn):
    conn.execute("""CREATE TABLE IF NOT EXISTS cloud_connections (
        id INTEGER PRIMARY KEY, label TEXT UNIQUE NOT NULL, provider TEXT NOT NULL,
        scope TEXT NOT NULL, target TEXT NOT NULL, profile TEXT NOT NULL)""")


def save(conn, data):
    values = [data.get(key, "").strip() for key in ("label", "provider", "scope", "target", "profile")]
    label, provider, scope, target, profile = values
    if not 1 <= len(label) <= 64:
        raise ValueError("Give the connection a name from 1 to 64 characters.")
    if provider == "aws":
        if not re.fullmatch(r"[a-z]{2}(?:-[a-z0-9]+)+-[0-9]+", scope):
            raise ValueError("Enter an AWS region, such as us-east-1.")
        if not re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]", target):
            raise ValueError("Enter an S3 bucket name.")
        if profile and not re.fullmatch(r"[a-zA-Z0-9_.-]{1,64}", profile):
            raise ValueError("Enter a valid AWS profile name.")
    elif provider == "azure":
        if not re.fullmatch(r"[a-z0-9]{3,24}", scope):
            raise ValueError("Enter an Azure storage account name.")
        if not re.fullmatch(r"[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){1,61}[a-z0-9]", target):
            raise ValueError("Enter an Azure Blob container name.")
        if profile and not re.fullmatch(r"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}", profile):
            raise ValueError("Enter a valid Azure subscription ID.")
    else:
        raise ValueError("Select AWS or Azure.")
    conn.execute("INSERT INTO cloud_connections(label,provider,scope,target,profile) VALUES(?,?,?,?,?) "
                 "ON CONFLICT(label) DO UPDATE SET provider=excluded.provider,scope=excluded.scope,"
                 "target=excluded.target,profile=excluded.profile", values)


def aws_client(connection, service):
    import boto3
    from botocore.config import Config

    session = boto3.Session(profile_name=connection["profile"] or None, region_name=connection["scope"])
    return session.client(service, config=Config(connect_timeout=5, read_timeout=20,
                                                 retries={"total_max_attempts": 2}))


def azure_identity():
    from azure.identity import DefaultAzureCredential

    return DefaultAzureCredential()


def azure_container(connection, credential):
    from azure.storage.blob import ContainerClient

    return ContainerClient(
        f"https://{connection['scope']}.blob.core.windows.net",
        connection["target"], credential=credential, connection_timeout=5, read_timeout=20,
        retry_total=1)


def storage(connection, prefix=""):
    if connection["provider"] == "aws":
        with closing(aws_client(connection, "s3")) as client:
            result = client.list_objects_v2(Bucket=connection["target"], Prefix=prefix, MaxKeys=50)
        return {"items": [{"name": obj["Key"], "size": obj["Size"]} for obj in result.get("Contents", [])],
                "more": result.get("IsTruncated", False)}
    with azure_identity() as credential, azure_container(connection, credential) as container:
        blobs = list(islice(container.list_blobs(name_starts_with=prefix, results_per_page=51), 51))
    return {"items": [{"name": blob.name, "size": blob.size} for blob in blobs[:50]], "more": len(blobs) > 50}


def upload(connection, key, stream, length):
    if connection["provider"] == "aws":
        with closing(aws_client(connection, "s3")) as client:
            client.put_object(Bucket=connection["target"], Key=key, Body=stream,
                              ContentLength=length, IfNoneMatch="*")
    else:
        with azure_identity() as credential, azure_container(connection, credential) as container:
            container.upload_blob(key, stream, length=length, overwrite=False)


def inventory(connection, service):
    if connection["provider"] == "azure" and service == "resources":
        if not connection["profile"]:
            raise ValueError("Save an Azure subscription ID to enable service inventory.")
        from azure.mgmt.resource import ResourceManagementClient

        with azure_identity() as credential, ResourceManagementClient(credential, connection["profile"]) as client:
            items = [{"name": resource.name, "type": resource.type, "location": resource.location}
                     for resource in islice(client.resources.list(), 26)]
        return {"items": items[:25], "more": len(items) > 25}
    if connection["provider"] == "aws" and service in AWS_SERVICES:
        spec = AWS_SERVICES[service]
        with closing(aws_client(connection, spec.client)) as client:
            result = getattr(client, spec.operation)(**{spec.limit[0]: spec.limit[1]})
        entries = result.get(spec.items, [])
        if service == "ec2":
            entries = [instance["InstanceId"] for reservation in entries for instance in reservation["Instances"]]
        items = [{"name": entry[spec.name] if spec.name else entry} for entry in entries]
        return {"items": items[:25], "more": bool(result.get("NextToken") or result.get("NextMarker") or len(items) > 25)}
    raise ValueError("Select a service supported by this connection.")
