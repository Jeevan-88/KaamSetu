variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "aws_profile" {
  type    = string
  default = "kaamsetu"
}

variable "project_name" {
  type    = string
  default = "kaamsetu"
}

variable "github_repo_url" {
  type    = string
  default = "https://github.com/Jeevan-88/KaamSetu.git"
}

variable "public_key_path" {
  type    = string
  default = "~/.ssh/kaamsetu-ec2.pub"
}

variable "db_name" {
  type    = string
  default = "kaamsetu"
}

variable "db_username" {
  type    = string
  default = "kaamadmin"
}

variable "db_password" {
  type      = string
  sensitive = true
}

variable "gemini_api_key" {
  type      = string
  sensitive = true
}

variable "razorpay_key_id" {
  type      = string
  sensitive = true
  default   = ""
}

variable "razorpay_key_secret" {
  type      = string
  sensitive = true
  default   = ""
}

variable "razorpay_webhook_secret" {
  type      = string
  sensitive = true
  default   = ""
}

variable "client_origins" {
  type    = string
  default = "https://kaamsetu-tau.vercel.app,https://kaamsetu-jeevan-88s-projects.vercel.app,http://localhost:3000"
}
