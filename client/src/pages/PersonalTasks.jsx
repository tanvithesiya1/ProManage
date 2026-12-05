import React from 'react';
import Tasks from './Tasks';

const PersonalTasks = () => {
  return (
    <Tasks
      forcedScope="personal"
      pageTitle="Personal Tasks"
      pageDescription="Manage your personal tasks separately from organization work"
    />
  );
};

export default PersonalTasks;
