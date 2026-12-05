export const exportToCSV = (tasks, filename = 'tasks-report') => {
  const headers = ['Title', 'Description', 'Status', 'Priority', 'Assigned To', 'Due Date', 'Due Time', 'Created Date'];
  
  const csvContent = [
    headers.join(','),
    ...tasks.map(task => [
      `"${task.title}"`,
      `"${task.description || ''}"`,
      task.status,
      task.priority,
      `"${task.assignedTo?.name || ''}"`,
      new Date(task.dueDate).toLocaleDateString(),
      task.dueTime,
      new Date(task.createdAt).toLocaleDateString()
    ].join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}-${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  window.URL.revokeObjectURL(url);
};

export const exportToPDF = async (tasks, filename = 'tasks-report') => {
  // Simple HTML to PDF conversion
  const htmlContent = `
    <html>
      <head>
        <title>${filename}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          h1 { color: #1e293b; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f8fafc; font-weight: bold; }
          .status { padding: 4px 8px; border-radius: 12px; font-size: 12px; }
          .pending { background-color: #fef3c7; color: #92400e; }
          .in-progress { background-color: #dbeafe; color: #1e40af; }
          .completed { background-color: #d1fae5; color: #065f46; }
          .high { color: #dc2626; }
          .medium { color: #d97706; }
          .low { color: #059669; }
        </style>
      </head>
      <body>
        <h1>${filename} - ${new Date().toLocaleDateString()}</h1>
        <p>Total Tasks: ${tasks.length}</p>
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Assigned To</th>
              <th>Due Date</th>
            </tr>
          </thead>
          <tbody>
            ${tasks.map(task => `
              <tr>
                <td>${task.title}</td>
                <td><span class="status ${task.status}">${task.status.replace('-', ' ')}</span></td>
                <td><span class="${task.priority}">${task.priority}</span></td>
                <td>${task.assignedTo?.name || ''}</td>
                <td>${new Date(task.dueDate).toLocaleDateString()} ${task.dueTime}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.print();
};

export const exportSalaryToCSV = (rows, filename = 'salary-report') => {
  const headers = [
    'Name',
    'Base Salary',
    'Total Tasks',
    'Completed Tasks',
    'On-Time Tasks',
    'Late Tasks',
    'Incomplete Tasks',
    'Bonus',
    'Final Salary',
    'Month'
  ];

  const csvContent = [
    headers.join(','),
    ...rows.map((row) => [
      `"${row.name || ''}"`,
      row.baseSalary ?? 0,
      row.totalTasks ?? 0,
      row.completedTasks ?? 0,
      row.onTimeTasks ?? 0,
      row.lateTasks ?? 0,
      row.incompleteTasks ?? 0,
      row.bonus ?? 0,
      row.finalSalary ?? 0,
      row.month || ''
    ].join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}-${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  window.URL.revokeObjectURL(url);
};
