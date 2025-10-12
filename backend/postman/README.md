# RCK Employee System API – Postman Guide

Import the bundled Postman collection to quickly exercise the backend API.

## Requirements

- Running backend service (`npm run dev` from `backend/`), default base URL `http://localhost:4000`.
- Postman Desktop or Postman Web with the desktop agent.

## Import Steps

1. Open Postman and choose **Import**.
2. Select the file `backend/postman/RCK_Employee_System.postman_collection.json`.
3. After import, locate the collection variables (right sidebar) and adjust:
   - `base_url` – change if your server runs on a different host/port.
   - `token` – leave empty for now; you will populate it after logging in.

## Obtain an Access Token

1. Expand the **Auth** folder and send the **Login** request.
2. Copy the `token` value from the JSON response.
3. Paste the token into the collection variable `token`. All protected requests automatically use `Authorization: Bearer {{token}}`.

## Using the Requests

- Each folder groups related endpoints (employees, positions, contracts, salary slips, attendance).
- Paths containing `{{employeeId}}`, `{{positionId}}`, and similar tokens require you to set those variables per request (Params tab → Path Variables) or inline within the request body.
- The **Employees / Import Employees (CSV)** request expects a CSV file that matches `backend/examples/employees_sample.csv`.
- `GET /employees/export` streams a CSV file; Postman shows it under the **Body** tab or offers a download.
- The **Utilities / Health Check** request is public and lets you confirm the server is reachable.

That’s it—you can now run, duplicate, and customize the requests to suit your testing workflow.
