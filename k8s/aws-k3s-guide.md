# AWS + k3s (single node) deployment guide

Goal: deploy the full stack (frontend, backend, python-ai, postgres, minio, turn) on one EC2 instance with HTTPS.

## 1) AWS prerequisites

- EC2 instance (Ubuntu 22.04/24.04). Suggested: `t3.medium`.
- Elastic IP (recommended).
- Security Group inbound:
  - `80/tcp`, `443/tcp` (ingress)
  - `3478/udp`, `3478/tcp` (TURN)
  - `49160-49200/udp` (TURN relay range, adjust if you change values)

## 2) Install k3s

On the EC2 host:

```bash
curl -sfL https://get.k3s.io | sh -s - --write-kubeconfig-mode 644
kubectl get nodes
```

## 3) Install ingress-nginx

```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.11.5/deploy/static/provider/cloud/deploy.yaml
kubectl -n ingress-nginx get pods
```

## 4) Install cert-manager (Let's Encrypt)

```bash
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.16.2/cert-manager.yaml
kubectl -n cert-manager get pods
```

Create a ClusterIssuer:

```bash
kubectl apply -f k8s/manifests/cert-manager/cluster-issuer-letsencrypt.yaml
```

Edit `k8s/manifests/cert-manager/cluster-issuer-letsencrypt.yaml` and set your email before applying.

## 5) Build & push images (GitHub Actions)

This repo includes a workflow in `.github/workflows/docker-images.yml` (GHCR).

Configure in your GitHub repo:
- `GHCR_TOKEN` (PAT) if needed, or use `GITHUB_TOKEN` with proper permissions.

Images are expected as:
- `ghcr.io/<owner>/aigympro-backend:<tag>`
- `ghcr.io/<owner>/aigympro-frontend:<tag>`
- `ghcr.io/<owner>/aigympro-python-ai:<tag>`

## 6) Deploy the stack via Helm

```bash
helm upgrade --install aigympro k8s/helm/aigympro -n aigympro --create-namespace -f k8s/helm/values-prod.yaml
```

## 7) Verify

```bash
kubectl -n aigympro get pods
kubectl -n aigympro get ingress
```

## Notes

- Postgres & MinIO are deployed in-cluster with PVCs (k3s local-path provisioner).
- TURN runs with host networking on the node for reliable UDP behavior.

## Required configuration

Before deploying, edit `k8s/helm/values-prod.yaml`:
- `global.domain` (your main HTTPS domain for the app)
- `backend.env.JWT_SECRET` (Base64)
- `backend.env.TURN_HOST` (public hostname or public IP of the EC2)
- `backend.env.TURN_SECRET` (must match coturn secret)
- `turn.secret` (must match)

Also ensure your DNS A records point to the EC2 public IP:
- `global.domain`
- `backend.env.TURN_HOST` (can be same IP)
