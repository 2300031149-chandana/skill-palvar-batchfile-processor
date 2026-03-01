CREATE DATABASE IF NOT EXISTS batch_processor;
USE batch_processor;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','user') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS uploaded_files (
  file_id VARCHAR(36) PRIMARY KEY,
  user_id INT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_type ENUM('csv','txt','json') NOT NULL,
  file_size INT NOT NULL,
  upload_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processed_status ENUM('pending','processing','done','error') DEFAULT 'pending',
  total_rows INT DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS processed_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  result_data JSON NOT NULL,
  processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (file_id) REFERENCES uploaded_files(file_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS file_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_id VARCHAR(36) NOT NULL,
  record_data JSON NOT NULL,
  FOREIGN KEY (file_id) REFERENCES uploaded_files(file_id) ON DELETE CASCADE
);
