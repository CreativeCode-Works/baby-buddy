# Baby Buddy - Complete Activity Tracker

A comprehensive baby activity tracking application inspired by [babybuddy/babybuddy](https://github.com/babybuddy/babybuddy). Built with Next.js, TypeScript, and SQLite, this self-hosted solution helps caregivers monitor and predict baby's needs through detailed activity tracking.

## Features

### Core Tracking
- **Feeding Tracking**: Log breast milk, formula, fortified breast milk, or solid food with detailed method tracking (left/right/both breasts, bottle, parent/self-fed) and amount measurements
- **Sleep Tracking**: Record sleep sessions with automatic duration calculation and nap classification
- **Diaper Changes**: Track wet/solid changes with color and amount details
- **Tummy Time**: Monitor developmental playtime with optional milestone tracking
- **Pumping**: Log pumping sessions with duration and amount

### Timer System
- **Active Timers**: Start timers for any activity to track duration in real-time
- **Multiple Timers**: Run multiple timers simultaneously for different children or activities
- **Timer Controls**: Start, stop, restart, and delete timers with live countdown

### Multi-User & Multi-Child Support
- **User Authentication**: Secure registration and login system with password hashing
- **Multiple Children**: Track activities for multiple babies/children
- **Child Profiles**: Manage children with names and birth dates
- **User-specific Data**: Each user sees only their own children and activities

### User Interface
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **Dark Mode**: Automatic dark mode support based on system preferences
- **Activity Timeline**: View all activities in chronological order with detailed information
- **Quick Actions**: One-click access to common tracking tasks
- **Real-time Updates**: Live timer updates and instant activity logging

### Data Management
- **SQLite Database**: Local database storage with Drizzle ORM
- **Data Persistence**: All data stored permanently in SQLite
- **Activity History**: Full timeline of all tracked activities
- **Delete Functionality**: Remove activities and children as needed

## Technology Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript for type safety
- **Database**: SQLite with better-sqlite3
- **ORM**: Drizzle ORM for type-safe database queries
- **Authentication**: JWT-based authentication with bcrypt password hashing
- **Styling**: Tailwind CSS v4 with responsive design
- **Date Handling**: date-fns for time formatting

## Getting Started

### Prerequisites
- Node.js 18+ installed
- npm or yarn package manager

### Installation

1. **Clone or navigate to the project**:
```bash
cd baby-buddy
```

2. **Install dependencies**:
```bash
npm install
```

3. **Start the development server**:
```bash
npm run dev
```

4. **Open in your browser**:
Navigate to [http://localhost:3000](http://localhost:3000)

5. **Create your account**:
- Click "Register" on the auth page
- Enter your name, email, and password
- Start adding children and tracking activities!

### First Time Setup

1. Register a new account
2. Add your first child (name and birth date)
3. Start tracking activities using the quick action buttons
4. Start timers for ongoing activities
5. View your activity timeline to see all logged events

## Usage

### Adding a Child
1. Click the "+ Add Child" button on the dashboard
2. Enter first name, last name, and birth date
3. Click "Add Child"

### Logging Activities

**Feeding**:
- Click the feeding icon
- Select type (breast milk, formula, etc.)
- Choose method (left breast, right breast, bottle, etc.)
- Optionally enter amount and notes
- Set start/end time or leave blank for current time

**Sleep**:
- Click the sleep icon
- Set start time and optionally end time
- Add notes if desired
- Duration is calculated automatically
- Naps are auto-classified (< 3 hours)

**Diaper Change**:
- Click the diaper icon
- Check wet and/or solid
- If solid, optionally select color and amount
- Add notes if needed

**Tummy Time**:
- Click the tummy time icon
- Set start/end time
- Optionally record milestones (e.g., "Rolled over")

### Using Timers
1. Click "Start Timer" quick action
2. Timer begins counting immediately
3. Timer appears in "Active Timers" section
4. Use "Restart" to reset timer to 00:00:00
5. Use "Stop" to pause (can convert to activity later)
6. Use "✕" to delete timer

## Deployment

### Vercel (Recommended for Cloud Hosting)

1. **Push to GitHub**:
```bash
git init
git add .
git commit -m "Initial Baby Buddy setup"
git remote add origin YOUR_REPO_URL
git push -u origin main
```

2. **Deploy to Vercel**:
- Visit [vercel.com](https://vercel.com)
- Click "New Project"
- Import your GitHub repository
- Vercel auto-detects Next.js settings
- Click "Deploy"
- Your app will be live at `your-app.vercel.app`

3. **Environment Variables** (optional):
Add in Vercel dashboard settings:
```
JWT_SECRET=your-random-secret-key-here
```

### Self-Hosting

For 24/7 access from anywhere using your own server:

**Option 1: Using ngrok (quick testing)**:
```bash
npm run build
npm start
# In another terminal:
npx ngrok http 3000
```

**Option 2: Using Cloudflare Tunnel (production)**:
```bash
npm run build
npm start
# In another terminal:
cloudflared tunnel --url localhost:3000
```

**Option 3: Traditional VPS Deployment**:
1. Deploy to a VPS (DigitalOcean, Linode, AWS, etc.)
2. Set up nginx reverse proxy
3. Configure SSL with Let's Encrypt
4. Use PM2 for process management:
```bash
npm install -g pm2
npm run build
pm2 start npm --name "baby-buddy" -- start
pm2 save
pm2 startup
```

### Docker Deployment (Coming Soon)

A Docker configuration will be added for easy containerized deployment.

## Database

The app uses SQLite for data storage:
- Database file location: `./data/baby-buddy.db`
- Automatically created on first run
- Includes all tables for users, children, activities, and timers
- Backup recommended: Simply copy the `data` directory

### Backup Your Data

**Manual Backup**:
```bash
cp -r data data-backup-$(date +%Y%m%d)
```

**Automated Backups**:
Add to crontab:
```bash
0 2 * * * cp -r /path/to/baby-buddy/data /path/to/backups/baby-buddy-$(date +\%Y\%m\%d)
```

## API Endpoints

The app provides RESTful API endpoints:

- `POST /api/auth/register` - Create new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/session` - Get current session
- `GET /api/children` - Get all children
- `POST /api/children` - Add new child
- `GET /api/timers` - Get active timers
- `POST /api/timers` - Start new timer
- `PUT /api/timers` - Update timer (stop/restart)
- `DELETE /api/timers` - Delete timer
- `GET /api/activities` - Get activities (with filters)
- `POST /api/activities` - Log new activity
- `DELETE /api/activities` - Delete activity

## Comparison with Original Baby Buddy

This implementation includes the core features of the original Baby Buddy:

**Included**:
- ✅ Multi-user authentication
- ✅ Multi-child support
- ✅ Timer functionality
- ✅ Feeding tracking (type, method, amount)
- ✅ Sleep tracking (with nap detection)
- ✅ Diaper tracking (wet/solid, color)
- ✅ Tummy time tracking
- ✅ Activity timeline
- ✅ Responsive UI
- ✅ Self-hosted capability

**Future Enhancements** (to match original):
- Growth tracking (weight, height, head circumference, temperature)
- Pumping sessions
- Notes with images and tags
- Data export (CSV/PDF)
- Statistics and charts
- API documentation
- Multiple language support

## Troubleshooting

**Database errors**:
- Ensure `data` directory is writable
- Check file permissions: `chmod 755 data`

**Authentication issues**:
- Clear cookies and try again
- Check JWT_SECRET environment variable

**Port already in use**:
```bash
lsof -ti:3000 | xargs kill -9
npm run dev
```

## Contributing

This is a personal/family use project. Feel free to fork and customize for your own needs!

## License

MIT License - feel free to use and modify as needed.

## Acknowledgments

Inspired by the excellent [Baby Buddy](https://github.com/babybuddy/babybuddy) project by Christopher Charbonneau Wells and contributors.

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review the code in the repository
3. Open an issue on GitHub

---

**Made with ❤️ for parents and caregivers everywhere**
