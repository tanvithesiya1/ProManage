const nodemailer = require('nodemailer');

let _transporter = null;

const getTransporter = async () => {
  if (_transporter) return _transporter;

  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    _transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: false,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
    });
  } else {
    const testAccount = await nodemailer.createTestAccount();
    console.log('\n📧 Ethereal Email Account Created:');
    console.log(`   User: ${testAccount.user}`);
    console.log(`   Pass: ${testAccount.pass}`);
    console.log('   View emails at: https://ethereal.email/messages\n');
    _transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass }
    });
    _transporter._fromAddress = testAccount.user;
  }

  return _transporter;
};

const sendEmail = async (to, subject, html) => {
  try {
    const transporter = await getTransporter();
    const from = transporter._fromAddress || process.env.EMAIL_USER;
    const info = await transporter.sendMail({
      from: `"ProManage" <${from}>`,
      to,
      subject,
      html
    });
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`📬 Email Preview URL: ${previewUrl}`);
    }
    return true;
  } catch (error) {
    console.error('Email error:', error.message);
    return false;
  }
};

const sendWelcomeEmail = async (user) => {
  const html = `
    <h2>Welcome to ProManage, ${user.name}!</h2>
    <p>Your account has been created successfully.</p>
    <p>Mode: ${user.mode}</p>
    <p>Role: ${user.role}</p>
  `;
  return sendEmail(user.email, 'Welcome to ProManage', html);
};

const sendTaskAssignmentEmail = async (user, task) => {
  const html = `
    <h2>New Task Assigned</h2>
    <p>Hi ${user.name},</p>
    <p>A new task has been assigned to you:</p>
    <p><strong>${task.title}</strong></p>
    <p>Due: ${new Date(task.dueDate).toLocaleDateString()} at ${task.dueTime}</p>
    <p>Priority: ${task.priority}</p>
  `;
  return sendEmail(user.email, 'New Task Assignment', html);
};

const sendDeadlineReminderEmail = async (user, task) => {
  const html = `
    <h2>Task Deadline Reminder</h2>
    <p>Hi ${user.name},</p>
    <p>Reminder: The following task is due soon:</p>
    <p><strong>${task.title}</strong></p>
    <p>Due: ${new Date(task.dueDate).toLocaleDateString()} at ${task.dueTime}</p>
  `;
  return sendEmail(user.email, 'Task Deadline Reminder', html);
};

const sendOTPEmail = async (to, name, otp) => {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:32px;border:1px solid #e2e8f0;border-radius:12px">
      <h2 style="color:#0ea5e9;margin-bottom:8px">ProManage</h2>
      <p style="color:#334155">Hi ${name},</p>
      <p style="color:#334155">Your verification OTP is:</p>
      <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#0f172a;background:#f1f5f9;padding:16px;border-radius:8px;text-align:center;margin:16px 0">${otp}</div>
      <p style="color:#64748b;font-size:13px">This OTP expires in 10 minutes. Do not share it with anyone.</p>
    </div>
  `;
  return sendEmail(to, 'Your ProManage OTP', html);
};

module.exports = { sendEmail, sendOTPEmail, sendWelcomeEmail, sendTaskAssignmentEmail, sendDeadlineReminderEmail };
