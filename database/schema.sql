-- ============================================================
-- NexLink - URL Management System
-- Database Schema (MySQL 8.0+)
--
-- NOTE: There is no public user registration. The `admins` table
-- holds the single administrator account (seeded automatically on
-- server startup from ADMIN_EMAIL / ADMIN_PASSWORD in .env — see
-- server/utils/seedAdmin.js). Short URLs are created by anonymous
-- visitors and are managed globally through the admin dashboard.
-- ============================================================

CREATE DATABASE IF NOT EXISTS nexlink
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE nexlink;

-- ------------------------------------------------------------
-- Table: admins
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_admins_email (email)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Table: urls
-- Created publicly (no account required). admin_id records which
-- admin created a link from the dashboard, if any — it is NULL for
-- links created anonymously through the public homepage.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS urls (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT DEFAULT NULL,
  original_url TEXT NOT NULL,
  short_code VARCHAR(20) NOT NULL UNIQUE,
  custom_alias VARCHAR(50) DEFAULT NULL,
  qr_code_path MEDIUMTEXT DEFAULT NULL,
  click_count INT NOT NULL DEFAULT 0,
  last_accessed_at DATETIME DEFAULT NULL,
  expires_at DATETIME DEFAULT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_urls_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL,
  INDEX idx_urls_short_code (short_code),
  INDEX idx_urls_original_url (original_url(255)),
  INDEX idx_urls_is_active (is_active),
  INDEX idx_urls_expires_at (expires_at)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Table: click_history
-- Stores individual click events for analytics/trends
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS click_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  url_id INT NOT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  referrer VARCHAR(255) DEFAULT NULL,
  clicked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_click_history_url FOREIGN KEY (url_id) REFERENCES urls(id) ON DELETE CASCADE,
  INDEX idx_click_history_url_id (url_id),
  INDEX idx_click_history_clicked_at (clicked_at)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Table: auth_audit_log
-- Tracks admin login attempts (success/failure) for security auditing
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auth_audit_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT DEFAULT NULL,
  email VARCHAR(255) NOT NULL,
  event_type ENUM('LOGIN_SUCCESS', 'LOGIN_FAILURE', 'ACCOUNT_LOCKED', 'LOGOUT') NOT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_auth_audit_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL,
  INDEX idx_auth_audit_email (email),
  INDEX idx_auth_audit_created_at (created_at)
) ENGINE=InnoDB;
