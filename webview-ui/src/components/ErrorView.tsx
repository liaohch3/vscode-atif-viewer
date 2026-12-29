import React from 'react';

interface ErrorViewProps {
  title: string;
  message: string;
}

export const ErrorView: React.FC<ErrorViewProps> = ({ title, message }) => {
  return (
    <div className="error-container">
      <div className="error-icon" aria-hidden="true">
        📄
      </div>
      <div className="error-title">{title}</div>
      <div className="error-message">{message}</div>
    </div>
  );
};
