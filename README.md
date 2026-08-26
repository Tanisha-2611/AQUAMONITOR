# 🌊 AquaMonitor — Professional Aquatic-Themed Water Quality DBMS (Supabase Enabled)

**AquaMonitor** is an enterprise-grade, responsive **Water Quality Monitoring System** built as a pure **DBMS web application** within an atmospheric **underwater aquarium environment**. 

It eliminates IoT hardware complexities in favor of structured manual data entry, relational **Supabase PostgreSQL** cloud storage (with local SQLite fallback), calculated Water Health Index metrics, automated threshold breach alerts, and real-time analytical dashboards.

---

## 🌟 Visual Theme & Atmosphere

- **Deep Ocean Aesthetic**: Dark ocean navy (`#050d18`, `#081726`), dark teal (`#0b2238`), aquatic cyan (`#00d2ff`), and soft turquoise (`#14b8a6`).
- **Swimming Fish Animation**: Subtle, multi-layered SVG fish swimming across the background with natural undulating tail fins, varied depths, and speeds (`z-index: 0`).
- **Rising Bubbles & Caustics**: Naturally oscillating rising bubbles, ambient sun light rays drifting across the deep water, and floating marine snow particles.
- **Glassmorphic UI**: Translucent floating data cards (`backdrop-filter: blur(16px)`), glowing accents, and responsive layout.

---

## 🗄️ Database Architecture: Supabase (PostgreSQL) + Local SQLite

AquaMonitor features a unified database layer (`db/dbAdapter.js`) supporting **Supabase Cloud PostgreSQL**:

### Database Tables
1. `users`: User authentication, roles (`admin`, `operator`).
2. `water_samples`: Relational storage of water samples with primary key `sample_id`, `location`, `ph`, `tds`, `temperature`, `turbidity`, `status`, `health_index`, `sample_date`, `sample_time`, `notes`.
3. `alerts`: Automated threshold breach logs with foreign key `sample_id`, `parameter`, `severity`, `status` (`ACTIVE`/`RESOLVED`), `resolved_by`.
4. `system_settings`: Configurable water evaluation thresholds and DBMS properties.

---

## ⚡ How to Connect Your Supabase Project

### Method 1: Using the Web UI (Recommended)
1. Open the application (`http://localhost:3000`) and navigate to **Settings**.
2. Under **Supabase Cloud Database**, enter your **Supabase Project URL** and **API Key**.
3. Click **Test & Connect to Supabase**.
4. Click **📄 View Supabase SQL Schema**, copy the script and run it in the [Supabase SQL Editor](https://app.supabase.com).
5. Click **Migrate Local Samples to Supabase** to upload all initial records to your cloud database!

### Method 2: Using `.env`
Edit `.env` in the root directory:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-anon-or-service-key
```
Then execute [db/supabase_schema.sql](file:///c:/Users/NITHISSIVAKUMARADHA/Desktop/TANS/db/supabase_schema.sql) in your Supabase SQL Editor.

---

## 🚀 Key Features

### 1. 🛡️ Authentication & Demo Access
- Glassmorphic login card with demo accounts:
  - **Administrator**: `admin` / `admin123`
  - **Operator**: `operator` / `operator123`

### 2. 📊 Main Dashboard
- **Water Health Index Ring Gauge**: Circular SVG progress gauge dynamically calculated using EPA/WHO parameter weightings (0-100%).
- **4 Parameter Cards**: Live pH Level, TDS (mg/L), Temperature (°C), and Turbidity (NTU) with status dots and trend indicators.
- **Overall Status Banner**: 🟢 GOOD, 🟡 MODERATE, 🔴 POOR status classification.
- **Recent Water Samples Table**: Instant view of recent records with View, Edit, and Delete actions.

### 3. 📝 Water Quality Data Management (Full CRUD)
- **CREATE**: `+ Add Water Sample` form with auto-generated sequential IDs (`WQ-016`), location selector, date/time pickers, and **live real-time Water Health Index preview calculation** as numbers are typed.
- **READ**: Relational database table with pagination, multi-column sorting, and **database-level search and filtering** (Keyword search, Location, Status, pH range).
- **UPDATE**: Edit existing sample records with instant recalculation and alert updates.
- **DELETE**: Delete confirmation dialog with cascade alert removal.
- **DETAILS**: Detailed underwater modal showcasing full parameter breakdown and benchmark evaluations.

### 4. 📈 Analytics & Trends
- Average KPI summary cards (Average pH, Average TDS, Average Temperature, Average Turbidity).
- **pH Historical Trend**: Glowing line chart across timeline.
- **TDS Historical Trend**: Mineral concentration timeline curve.
- **Water Quality Distribution**: Interactive donut chart.
- **Monitoring Site Benchmark Table**: Per-location aggregated statistics.

### 5. 🚨 Automated Threshold Alerts
- Real-time detection of high TDS, acidic/alkaline pH, elevated turbidity, or thermal anomalies.
- Severity classification (**CRITICAL** / **WARNING**).
- **"Mark as Resolved"** action button updating the database.

---

## 💻 How to Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start the application
npm start
```

Open your browser and navigate to:
```
http://localhost:3000
```
