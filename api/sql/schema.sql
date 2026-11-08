CREATE TABLE IF NOT EXISTS roles (
 code VARCHAR(40) PRIMARY KEY, name VARCHAR(150) NOT NULL, description TEXT, permissions JSON NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS users (
 id INT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(100) NOT NULL UNIQUE, name VARCHAR(150) NOT NULL, email VARCHAR(200) NOT NULL UNIQUE,
 password_hash VARCHAR(200) NOT NULL, role VARCHAR(40) NOT NULL, department VARCHAR(200) NOT NULL, data JSON NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (role) REFERENCES roles(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- Business tables, identity triggers and the read-only records view are installed
-- by database/migrate-records.mjs after this base schema (also for existing DBs).
CREATE TABLE IF NOT EXISTS files (
 id CHAR(36) PRIMARY KEY, original_name VARCHAR(255) NOT NULL, stored_name VARCHAR(100) NOT NULL, mime VARCHAR(120) NOT NULL, size INT NOT NULL,
 uploaded_by INT NULL, public_token_hash VARCHAR(64) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (uploaded_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS audit_logs (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, record_id CHAR(36) NOT NULL, actor_id INT NOT NULL, action VARCHAR(60) NOT NULL, details JSON NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (actor_id) REFERENCES users(id), INDEX idx_audit_record (record_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS notifications (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, title VARCHAR(255) NOT NULL, record_id CHAR(36), module VARCHAR(40), is_read BOOLEAN DEFAULT FALSE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id), INDEX idx_notifications_user (user_id,is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS mail_outbox (
 id CHAR(36) PRIMARY KEY, record_id CHAR(36) NOT NULL, recipient VARCHAR(200) NOT NULL, subject VARCHAR(255) NOT NULL,
 body TEXT NOT NULL, cc VARCHAR(200), status VARCHAR(40) NOT NULL DEFAULT 'pending', error TEXT,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, sent_at TIMESTAMP NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- Add defaults for the new module without overwriting explicit role settings.
UPDATE roles SET permissions=JSON_SET(permissions,'$.tests',JSON_OBJECT('view',TRUE,'create',TRUE,'edit',TRUE,'delete',TRUE,'approve',FALSE))
WHERE code='HR' AND JSON_CONTAINS_PATH(permissions,'one','$.tests')=0;
UPDATE roles SET permissions=JSON_SET(permissions,'$.tests',JSON_OBJECT('view',TRUE,'create',FALSE,'edit',FALSE,'delete',FALSE,'approve',FALSE))
WHERE code='DIRECTOR' AND JSON_CONTAINS_PATH(permissions,'one','$.tests')=0;
