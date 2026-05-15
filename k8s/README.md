# Kubernetes deployment (AWS + k3s)

This directory contains Kubernetes manifests / Helm charts for deploying the whole stack on AWS.

Recommended approach (fast + "production-like" for a diploma):
- Single EC2 instance with `k3s`
- `ingress-nginx` for routing
- `cert-manager` for Let's Encrypt TLS
- Deploy app via Helm chart in `k8s/helm/aigympro`

Quick start guide is in `k8s/aws-k3s-guide.md`.

