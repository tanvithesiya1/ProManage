# ProManage - Personal & Organization Productivity Platform

![ProManage Logo](https://img.shields.io/badge/ProManage-Productivity%20Platform-blue?style=for-the-badge&logo=checkmarx)

**Final Year Major Project (Semester 6) | Fully Functional & Hosted**

A modern, full-stack productivity platform designed for both personal use and organizational team management. Built with React, Node.js, Express, and MongoDB using 100% free and open-source tools.

## Live Demo

- **Frontend**: [Deployed on Vercel/Netlify]
- **Backend**: [Deployed on Render/Railway]
- **Database**: MongoDB Atlas (Free Tier)

## Problem Statement

In today's fast-paced world, individuals and organizations struggle with:
- **Task Management**: Difficulty tracking and prioritizing tasks
- **Team Coordination**: Lack of clear responsibility and accountability
- **Productivity Insights**: No visibility into performance and bottlenecks
- **Deadline Management**: Frequent missed deadlines and poor time management

## Solution: ProManage

ProManage solves these problems by providing:

### **Personal Mode** (Individual Users)
- **Daily Planning**: Organize tasks with priorities and deadlines
- **Time Management**: Track completion rates and productivity trends
- **Deadline Alerts**: Never miss important deadlines
- **Progress Analytics**: Visual insights into personal productivity

### **Organization Mode** (Team Management)
- **Role-Based Access**: Boss, Manager, and Employee hierarchies
- **Task Assignment**: Clear delegation and responsibility tracking
- **Team Analytics**: Monitor team performance and workload distribution
- **Accountability**: Track who's doing what and when

## System Architecture
```
[ React Client ] <--> [ Express Server ] <--> [ MongoDB Atlas ]
  - Dashboard          - REST APIs           - Users
  - Task Mgmt          - AuthN/AuthZ         - Organizations
  - Analytics          - Data Logic          - Tasks
  - User Mgmt                              - Analytics
```


## Role Hierarchy

### Personal Mode
- **Personal User**: Complete control over their own tasks

### Organization Mode
- **Boss/Admin**: Full organizational control, user management, analytics
- **Manager**: Task assignment, team monitoring, progress tracking
- **Employee**: Task completion, status updates, personal dashboard

## Tech Stack

### Frontend
- **React 18** with Vite for fast development
- **Tailwind CSS** for modern, responsive UI
- **React Router** for navigation
- **React Hook Form** for form management
- **Chart.js** for analytics visualization
- **Axios** for API communication
- **React Hot Toast** for notifications

### Backend
- **Node.js** with Express.js framework
- **MongoDB** with Mongoose ODM
- **JWT** for authentication
- **bcryptjs** for password hashing
- **Express Validator** for input validation
- **Helmet** for security headers
- **CORS** for cross-origin requests

### Development & Deployment
- **Vite** for frontend build tool
- **Nodemon** for development server
- **ESLint** for code quality
- **Git** for version control

## Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MongoDB Atlas account (free)
- Git

### 1. Clone Repository
```bash
git clone https://github.com/yourusername/promanage.git
cd promanage
```

### 2. Backend Setup
```bash
cd server
npm install

# Create .env file
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret

# Seed database with sample data
npm run seed

# Start development server
npm run dev
```

Note: OTPs are logged to the server console in development.

### 3. Frontend Setup
```bash
cd ../client
npm install

# Start development server
npm run dev
```

### 4. Access Application
- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Demo Credentials

### Admin User
- **Admin**: promanage.admin@gmail.com / Admin@12345

### Organization Users
- **Boss**: john.smith@gmail.com / Pass@1234
- **Manager**: sarah.johnson@gmail.com / Pass@1234
- **Employee**: emily.chen@gmail.com / Pass@1234

### Personal Users
- **Personal**: alex.thompson@gmail.com / Pass@1234

## Features

### Authentication & Authorization
- [x] User registration with mode selection
- [x] JWT-based authentication
- [x] Role-based access control
- [x] Secure password hashing
- [x] OTP-based verification on registration/login

### Dashboard
- [x] Role-based dashboard views
- [x] Today's tasks overview
- [x] Overdue task alerts
- [x] Quick task creation
- [x] Productivity metrics

### Task Management
- [x] Create, edit, delete tasks
- [x] Priority levels (Low, Medium, High)
- [x] Status tracking (Pending, In Progress, Completed)
- [x] Due date and time management
- [x] Task assignment (Organization mode)
- [x] Advanced filtering and search

### Analytics
- [x] Personal productivity charts
- [x] Team performance analytics
- [x] Completion rate tracking
- [x] Weekly trend analysis
- [x] User-wise performance metrics

### User Management (Organization)
- [x] Team member overview
- [x] Role management (Boss only)
- [x] User deactivation
- [x] Organization hierarchy

### Profile Management
- [x] Profile information updates
- [x] Password change
- [x] Account settings

## UI/UX Features

- **Dark Mode First**: Eye-friendly design
- **Fully Responsive**: Works on desktop, tablet, and mobile
- **Modern Design**: Clean, professional interface
- **Smooth Animations**: Subtle transitions and interactions
- **Accessibility**: WCAG compliant design
- **Professional Color Palette**: Midnight Navy, Electric Blue, Cyan accents

## API Documentation

### Authentication Endpoints
```
POST /api/auth/register - User registration
POST /api/auth/login    - User login
POST /api/auth/request-otp - Resend OTP
POST /api/auth/verify-otp  - Verify OTP and complete login
```

### User Endpoints
```
GET    /api/users/me           - Get current user
PATCH  /api/users/profile      - Update profile
PATCH  /api/users/password     - Change password
GET    /api/users/admin/directory - Admin-only user directory (name/email/role/mode)
GET    /api/users/organization - Get org users (Boss/Manager)
PATCH  /api/users/:id/role     - Update user role (Boss)
DELETE /api/users/:id          - Deactivate user (Boss)
```

### Task Endpoints
```
GET    /api/tasks     - Get tasks (with filters)
POST   /api/tasks     - Create task
PUT    /api/tasks/:id - Update task
DELETE /api/tasks/:id - Delete task
```

### Analytics Endpoints
```
GET /api/analytics/personal      - Personal analytics
GET /api/analytics/organization  - Organization analytics
```

## Deployment Guide

### Frontend (Vercel)
1. Push code to GitHub
2. Connect Vercel to repository
3. Set build command: `npm run build`
4. Set output directory: `dist`
5. Deploy

### Backend (Render)
1. Push code to GitHub
2. Create new Web Service on Render
3. Set build command: `npm install`
4. Set start command: `npm start`
5. Add environment variables
6. Deploy

### Database (MongoDB Atlas)
1. Create free cluster
2. Create database user
3. Whitelist IP addresses
4. Get connection string
5. Update environment variables

## Environment Variables

### Server (.env)
```
PORT=5000
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/promanage
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

### Client (.env)
```
VITE_API_URL=http://localhost:5000/api
```

## Future Enhancements

### Phase 2 Features
- [ ] Real-time notifications
- [ ] File attachments for tasks
- [ ] Task comments and collaboration
- [ ] Calendar integration
- [ ] Mobile app (React Native)
- [ ] Email notifications
- [ ] Task templates
- [ ] Time tracking
- [ ] Gantt charts
- [ ] API rate limiting

### Advanced Features
- [ ] Multi-organization support
- [ ] Advanced reporting
- [ ] Integration with third-party tools
- [ ] Automated task assignment
- [ ] AI-powered productivity insights

## Testing

### Manual Testing Checklist
- [x] User registration and login
- [x] Task CRUD operations
- [x] Role-based access control
- [x] Dashboard functionality
- [x] Analytics generation
- [x] Responsive design
- [x] Cross-browser compatibility

### Test Scenarios
1. **Personal User Journey**
   - Register  Login  Create Tasks  View Analytics
2. **Organization Boss Journey**
   - Register Org  Manage Users  Assign Tasks  View Team Analytics
3. **Employee Journey**
   - Login  View Assigned Tasks  Update Status  Complete Tasks

## Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Author

**Your Name**
- GitHub: [@yourusername](https://github.com/yourusername)
- LinkedIn: [Your LinkedIn](https://linkedin.com/in/yourprofile)
- Email: your.email@example.com

## Acknowledgments

- **MongoDB Atlas** for free database hosting
- **Vercel/Netlify** for free frontend hosting
- **Render/Railway** for free backend hosting
- **React Team** for the amazing framework
- **Tailwind CSS** for the utility-first CSS framework
- **Chart.js** for beautiful charts

## Project Statistics

- **Total Files**: 50+
- **Lines of Code**: 5000+
- **Components**: 15+
- **API Endpoints**: 12+
- **Database Models**: 3
- **Features**: 25+

---

**ProManage** - Empowering productivity, one task at a time!

*Built with  for Final Year Major Project*
