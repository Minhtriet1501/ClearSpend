# ClearSpend: Project Dossier for Resume Writing

This document is source material for writing resume bullet points. It describes everything that was built, with scale and specifics, and ends with ready to adapt bullet points. Links are at the bottom.

## 1. One line summary

ClearSpend is a full stack public finance transparency platform with explainable anomaly detection, built solo and deployed on AWS with an automated CI/CD pipeline.

## 2. Overview

ClearSpend ingests public government spending data from multiple sources through an asynchronous pipeline, normalizes it into MongoDB, flags unusual spending with transparent statistical rules, and serves a searchable dashboard. It was built as a portfolio project to demonstrate backend, cloud, and DevOps skills for software engineering internship applications, over roughly two months from August to October 2026.

## 3. Role and scope

Sole developer. Designed the system architecture, wrote all backend and frontend code, provisioned and operated every piece of AWS infrastructure by hand through the CLI and console, built the deployment automation, and documented the design decisions as architecture decision records.

## 4. Technology stack

- Language and framework: Java 21, Spring Boot 4 (Spring Framework 7, Spring Data MongoDB)
- Database: MongoDB (Atlas M0 in production, MongoDB 7 in Docker locally)
- Frontend: Vue 3 with the Vite build tool
- AWS services: ECS on EC2, ECR, S3, CloudFront, SQS, Lambda (Python), EventBridge, Secrets Manager, IAM, CloudWatch, CloudTrail, Budgets, Elastic IP
- CI/CD: GitHub Actions with OpenID Connect federation to AWS
- Build and tooling: Maven, Docker (multi stage, cross architecture builds), JUnit 5, AWS SDK for Java v2

## 5. What was built, by capability

### Asynchronous data ingestion pipeline
Built a producer and consumer pipeline that is fully decoupled. A daily Amazon EventBridge rule triggers a Python AWS Lambda that enqueues one page job per page onto an Amazon SQS queue. A worker running on the EC2 task long polls the queue, fetches and normalizes each page, and writes it to MongoDB. Messages that fail five times are routed to a dead letter queue for inspection.

The pipeline ingests from two sources with different schemas, USAspending.gov (federal award data) and the City of Mesa, Arizona (Socrata open data), through a single pluggable connector interface, so adding a new source means implementing one interface. In total it ingested roughly 2,900 federal records and about 300 city records.

Every record is normalized into a canonical transaction and upserted on a unique natural key of source plus external id. Because SQS delivers at least once, correctness comes from this idempotent upsert, which makes reprocessing safe and gives effectively exactly once results. This was verified by killing the worker in the middle of a batch: the in flight messages reappeared after the visibility timeout, were reprocessed, and the document count converged with no loss and no duplicates.

### Explainable anomaly detection engine
Built an anomaly engine with two rules that run as MongoDB aggregation pipelines, with the application applying the thresholds and writing a human readable explanation for every flag.

- Spike versus median: computes a median spend per agency using the MongoDB median operator, then flags any payment above a configurable multiple of that median, marking it high severity at twenty times the median or more.
- Vendor concentration: uses a two stage group aggregation to compute each recipient's share of an agency's total spend, then flags any recipient taking more than half of the agency's spend, marking it high severity at eighty percent or more.

Running on the seeded data, the engine produced 218 spike flags and 11 vendor concentration flags. Statistical rules were chosen over machine learning because there are no fraud labels to train on and every flag has to be defensible to a user. Flags are idempotent on transaction id plus rule, so the job can be re run safely.

### REST API and search
Built a Spring Boot REST API, with all endpoints served under a single context path. The main feature is a dynamic search endpoint that filters transactions by agency, recipient, and minimum amount, building the MongoDB query at request time with Spring Data criteria (case insensitive regex for text fields, a range filter for amount) and returning paginated, sortable results. Additional endpoints expose the anomaly flags, trigger ingestion, report ingestion run history, and run the anomaly job.

### Frontend dashboard
Built a Vue 3 single page dashboard with two views. The transactions view offers the search bar with paging over results. The flags view lists detected anomalies with a severity badge and the plain language explanation. The frontend talks to the API through the same origin, so there is no CORS configuration to maintain.

### Cloud architecture and deployment
Designed and deployed a cost conscious all AWS architecture. A single Amazon CloudFront distribution fronts the entire application: the default path serves the Vue build from a private S3 bucket (locked down with Origin Access Control so only CloudFront can read it), and the API path is routed to the Spring Boot backend running as an ECS service on an EC2 t3.micro instance. Serving both tiers from one origin removes CORS and mixed content issues and provides free HTTPS through the default CloudFront certificate, with no custom domain and no load balancer required. The running cost stays close to zero on the AWS free tier, guarded by a billing budget alert.

### Secrets management
Migrated the database connection string out of the plaintext task definition into AWS Secrets Manager. The ECS task definition references the secret, and ECS injects it into the container at startup using the task execution role, which was granted least privilege access to read only that one secret. This keeps the credential out of the task definition and the image entirely, and required no change to the application code.

### CI/CD pipeline
Built a GitHub Actions pipeline that runs on every push to the main branch. It runs the unit tests first as a gate, and a failing test blocks all deploys. On a push it then deploys the backend and frontend in parallel. The backend job authenticates to AWS with OpenID Connect, builds the container image for the linux/amd64 architecture, tags it with the git commit SHA, pushes it to ECR, renders that image into the live task definition, registers a new revision, updates the ECS service, and waits for it to stabilize. The frontend job builds the Vue bundle, syncs it to S3, and invalidates the CloudFront cache. There are no long lived AWS access keys stored in the repository; all access is through short lived credentials from a scoped IAM role. Tagging images with the commit SHA makes the running revision traceable and turns a rollback into a single task definition change. The pipeline also skips entirely on documentation only changes.

### Testing
Refactored the core business logic (the anomaly rule thresholds and the search query builder) into pure functions so they could be unit tested without a database, then wrote unit tests that run as the CI gate. This separation of the decision logic from the data access code is what makes the rules testable in isolation.

## 6. Quantified highlights

- Ingested roughly 3,200 records from two heterogeneous government data sources through one connector interface
- Guaranteed effectively exactly once processing on an at least once queue using idempotent upserts, verified under worker failure
- Detected 229 anomalies (218 spending spikes, 11 vendor concentration cases) with explainable, auditable justifications
- Deployed a full stack application on AWS for approximately zero dollars per month using the free tier
- Automated the entire build, test, and deploy flow for both backend and frontend with zero stored cloud credentials
- Wrote 8 unit tests covering the anomaly thresholds and search query construction

## 7. Hard problems solved (shows depth in interviews)

- Debugged a GitHub Actions to AWS OIDC authentication failure that returned AccessDenied even though the trust policy looked correct. Found the root cause in AWS CloudTrail: GitHub's OIDC subject claim embeds immutable numeric identifiers (owner id and repo id), so a trust policy matching the plain owner and repository name never matched the real subject. Scoping the trust to the immutable subject fixed it.
- Fixed a cross architecture Docker build that failed with a QEMU emulation error when building an amd64 image on an arm64 Mac, by compiling the application natively and only targeting amd64 for the runtime layer.
- Diagnosed a CloudFront 504 gateway timeout caused by the custom origin defaulting to port 80 while the backend listened on 8080.
- Correctly separated the three distinct IAM roles in ECS (the EC2 instance role, the task execution role used to pull images and fetch secrets, and the task role used by the application itself), a common source of confusion.
- Caught a Spring Boot 4 property rename (the MongoDB connection property moved namespaces) that was silently writing to the wrong database.

## 8. Suggested resume bullet points (adapt as needed)

- Built a full stack public finance platform (Java 21, Spring Boot, MongoDB, Vue) that ingests, analyzes, and visualizes government spending data, deployed on AWS at near zero cost on the free tier.
- Engineered an asynchronous ingestion pipeline on AWS SQS, Lambda, and EventBridge that normalizes roughly 3,200 records from two heterogeneous data sources, using idempotent upserts to guarantee effectively exactly once processing despite at least once delivery.
- Designed an explainable anomaly detection engine on MongoDB aggregation pipelines that surfaced 229 flagged transactions with human readable justifications, chosen over machine learning to stay auditable without labeled data.
- Implemented a secretless CI/CD pipeline with GitHub Actions and AWS OpenID Connect that tests, builds, and deploys backend (ECS) and frontend (S3 and CloudFront) on every push, storing zero long lived cloud credentials and tagging images by commit for traceable rollbacks.
- Architected a single CloudFront distribution fronting both the static frontend and the containerized backend, eliminating CORS and mixed content while providing free HTTPS with no load balancer.
- Hardened credential handling by moving the database secret into AWS Secrets Manager with least privilege IAM, and resolved an OIDC trust failure by root causing it through CloudTrail.

## 9. Links

- Live demo: https://d2bkm3h6exrhk5.cloudfront.net
- Source code: https://github.com/Minhtriet1501/ClearSpend
- The repository README and docs/DECISIONS.md contain the full architecture and the design rationale.
