data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023*-x86_64"]
  }

  filter {
    name   = "state"
    values = ["available"]
  }
}

resource "aws_key_pair" "kaamsetu" {
  key_name   = "${var.project_name}-ec2-key"
  public_key = file(pathexpand(var.public_key_path))
}

resource "aws_instance" "backend" {
  ami                         = data.aws_ami.al2023.id
  instance_type               = "t3.micro"
  subnet_id                   = aws_subnet.public_a.id
  vpc_security_group_ids      = [aws_security_group.ec2.id]
  key_name                    = aws_key_pair.kaamsetu.key_name
  iam_instance_profile        = aws_iam_instance_profile.ec2.name
  associate_public_ip_address = true

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  user_data = templatefile("${path.module}/user_data.sh.tpl", {
    aws_region              = var.aws_region
    github_repo_url         = var.github_repo_url
    s3_bucket               = aws_s3_bucket.knowledge.bucket
    client_origins          = var.client_origins
    gemini_api_key          = var.gemini_api_key
    db_host                 = aws_db_instance.kaamsetu.address
    db_user                 = var.db_username
    db_password             = var.db_password
    db_name                 = var.db_name
    razorpay_key_id         = var.razorpay_key_id
    razorpay_key_secret     = var.razorpay_key_secret
    razorpay_webhook_secret = var.razorpay_webhook_secret
  })

  depends_on = [
    aws_db_instance.kaamsetu,
    aws_s3_bucket.knowledge,
  ]

  tags = {
    Name = "${var.project_name}-backend-ec2"
  }
}

resource "aws_eip" "backend" {
  domain = "vpc"

  tags = {
    Name = "${var.project_name}-backend-eip"
  }
}

resource "aws_eip_association" "backend" {
  instance_id   = aws_instance.backend.id
  allocation_id = aws_eip.backend.id
}

resource "aws_cloudfront_distribution" "api" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "KaamSetu HTTPS TLS edge proxy in front of EC2 Nginx backend"
  price_class     = "PriceClass_200"

  origin {
    domain_name = aws_eip.backend.public_dns
    origin_id   = "${var.project_name}-ec2-origin"

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "http-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id       = "${var.project_name}-ec2-origin"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    # AWS Managed Policies: CachingDisabled + AllViewer (forwards Socket.io Upgrade & API headers)
    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"
    origin_request_policy_id = "216adef6-5c7f-47e4-b989-5492eafa07d3"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }

  depends_on = [aws_eip_association.backend]
}
