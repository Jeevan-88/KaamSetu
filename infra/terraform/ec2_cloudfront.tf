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
