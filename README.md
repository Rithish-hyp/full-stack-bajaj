# BFHL Graph Analyzer — SRM Full Stack Engineering Challenge

## Project Structure

```
bajaj/
├── backend/
│   ├── controllers/
│   │   └── bfhlController.js   # Request handler + identity fields
│   ├── routes/
│   │   └── bfhlRoutes.js       # Express router
│   ├── utils/
│   │   └── graphUtils.js       # Core graph/tree algorithm
│   ├── tests/
│   │   └── test.js             # 10 test cases
│   ├── server.js               # Entry point (CORS, JSON, routes)
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── render.yaml                 # Render deploy config
└── vercel.json                 # Vercel deploy config
```

## Local Development

### Backend
```bash
cd backend
npm install
npm run dev        # uses nodemon
# or
npm start          # production
```
API will be at http://localhost:5000

### Frontend
Just open `frontend/index.html` in a browser (no build step needed).

## ⚙️ Before Deployment — Update Your Credentials

Open `backend/controllers/bfhlController.js` and replace:
```js
const USER_ID            = "rithikraj_24042006";
const EMAIL_ID           = "rithikraj@srmist.edu.in";
const COLLEGE_ROLL_NUMBER = "RA2311003010898";
```

## Deployment

### Backend → Render
1. Push repo to GitHub (make it public)
2. Go to https://render.com → New → Web Service
3. Connect your GitHub repo
4. Set:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**: Node
5. Deploy — you'll get `https://bfhl-api.onrender.com`

### Frontend → Vercel
1. Go to https://vercel.com → New Project → Import repo
2. Set **Root Directory** to `frontend`
3. Framework: **Other** (static)
4. Deploy — you'll get `https://bfhl-frontend.vercel.app`

### After Deployment
Update the API URL in the frontend's API URL input field (or hardcode in `app.js`):
```js
apiUrlInput.value = "https://bfhl-api.onrender.com";
```

## Run Tests
```bash
cd backend
npm test
```

## API Usage

**POST** `https://your-api.onrender.com/bfhl`

```json
{
  "data": ["A->B", "A->C", "B->D", "hello", "G->H", "G->H"]
}
```

Response follows the full schema with `user_id`, `email_id`, `college_roll_number`, `hierarchies`, `invalid_entries`, `duplicate_edges`, and `summary`.
