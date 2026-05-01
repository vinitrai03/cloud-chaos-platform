# ☁️ Cloud Reliability & Chaos Engineering Platform

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-v25-green?style=for-the-badge&logo=node.js)
![Docker](https://img.shields.io/badge/Docker-Containerized-blue?style=for-the-badge&logo=docker)
![React](https://img.shields.io/badge/React-Dashboard-61DAFB?style=for-the-badge&logo=react)
![Status](https://img.shields.io/badge/Status-In%20Progress-orange?style=for-the-badge)

**A production-grade platform that simulates and monitors microservice failures in a cloud environment.**

*Inspired by Netflix's Chaos Monkey — built to demonstrate SRE principles.*

</div>

---

## 🎯 What This Project Does

This platform simulates a real-world cloud system with **3 microservices** running independently. A central **Chaos Engine** can deliberately inject failures (crashes, slowdowns, errors) into these services — and a **Live Dashboard** visualizes the health impact in real time.

This mirrors how companies like **Netflix, Amazon, and Google** test the resilience of their cloud infrastructure.

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                    CLOUD CHAOS PLATFORM                        │
│                                                                │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────┐  │
│  │ Orders      │  │ Inventory   │  │  Notifications       │  │
│  │ Service     │  │ Service     │  │  Service             │  │
│  │ :3001       │  │ :3002       │  │  :3003               │  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬───────────┘  │
│         └────────────────┴──────────────────────┘             │
│                          │                                     │
│               ┌──────────▼──────────┐                         │
│               │   CHAOS ENGINE API  │  :4000                  │
│               └──────────┬──────────┘                         │
│                          │                                     │
│               ┌──────────▼──────────┐                         │
│               │   DASHBOARD (UI)    │  :5173                  │
│               └─────────────────────┘                         │
└────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Microservices | Node.js + Express | Lightweight, independent services |
| Containerization | Docker + Docker Compose | Run everything with one command |
| Chaos Engine | Express.js REST API | Inject & control failures |
| Frontend | React + Vite | Live monitoring dashboard |
| Charts | Recharts | Real-time metrics visualization |
| Version Control | Git + GitHub | Proof of work & collaboration |

---

## 🚀 Quick Start

```bash
# Clone the repository
git clone https://github.com/vinitrai03/cloud-chaos-platform.git
cd cloud-chaos-platform

# Start all services with Docker (one command!)
docker-compose up --build

# Access the services
# Dashboard:          http://localhost:5173
# Chaos Engine API:   http://localhost:4000
# Orders Service:     http://localhost:3001
# Inventory Service:  http://localhost:3002
# Notifications:      http://localhost:3003
```

---

## 💥 Chaos Experiments

| Experiment | Endpoint | What It Does |
|-----------|---------|-------------|
| Kill Service | `POST /chaos/kill` | Shuts down a service temporarily |
| Inject Latency | `POST /chaos/slow` | Adds delay to simulate network lag |
| Force Errors | `POST /chaos/error` | Makes service return HTTP 500 |
| CPU Spike | `POST /chaos/spike` | Simulates high CPU load |
| Restore | `POST /chaos/restore` | Returns service to normal |

---

## 📊 Key Concepts Demonstrated

- **Microservices Architecture** — Services that fail independently
- **Chaos Engineering** — Proactive failure injection
- **Observability** — Real-time metrics, health checks, logs
- **Containerization** — Docker-based deployment
- **SRE Principles** — SLA, SLO, MTTR, error rates

---

## 📁 Project Structure

```
cloud-chaos-platform/
├── services/
│   ├── orders/          ← Microservice 1 (Node.js)
│   ├── inventory/       ← Microservice 2 (Node.js)
│   └── notifications/   ← Microservice 3 (Node.js)
├── chaos-engine/        ← Core chaos API (Node.js)
├── dashboard/           ← React frontend
├── docker-compose.yml   ← Orchestration
└── README.md
```

---

## 👤 Author

**Vinit Rai** — Cloud Computing Project  
[GitHub](https://github.com/vinitrai03)

---

> *"Chaos Engineering is the discipline of experimenting on a system in order to build confidence in the system's capability to withstand turbulent conditions in production."* — Principles of Chaos Engineering
