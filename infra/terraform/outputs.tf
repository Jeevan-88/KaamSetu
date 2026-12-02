output "vpc_id" {
  value = aws_vpc.kaamsetu.id
}

output "s3_knowledge_bucket" {
  value = aws_s3_bucket.knowledge.bucket
}

output "rds_endpoint" {
  value = aws_db_instance.kaamsetu.endpoint
}

output "rds_address" {
  value = aws_db_instance.kaamsetu.address
}

output "ec2_public_ip" {
  value = aws_eip.backend.public_ip
}

output "ec2_public_dns" {
  value = aws_eip.backend.public_dns
}

output "api_tls_domain" {
  value = "${replace(aws_eip.backend.public_ip, ".", "-")}.sslip.io"
}

output "backend_https_url" {
  value = "https://${replace(aws_eip.backend.public_ip, ".", "-")}.sslip.io"
}
