CREATE DATABASE IF NOT EXISTS voice_book_store;
USE voice_book_store;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) UNIQUE NOT NULL,
    preferred_language VARCHAR(20) DEFAULT 'en',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS books (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    author VARCHAR(150) NOT NULL,
    language VARCHAR(20) NOT NULL DEFAULT 'English',
    category ENUM('academic', 'comics', 'novels', 'general') NOT NULL,
    price_buy DECIMAL(10,2) NOT NULL,
    price_rent DECIMAL(10,2) NOT NULL,
    stock_count INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    book_id INT NOT NULL,
    action ENUM('buy', 'rent', 'sell') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(30) DEFAULT 'completed',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (book_id) REFERENCES books(id)
);

CREATE TABLE IF NOT EXISTS search_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    query_text VARCHAR(250) NOT NULL,
    detected_language VARCHAR(20) NOT NULL,
    mood_tag VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    subject VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    sent_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

INSERT INTO users (name, email, preferred_language)
VALUES
('Rahul Kumar', 'rahul@example.com', 'hi'),
('Sravani Reddy', 'sravani@example.com', 'te')
ON DUPLICATE KEY UPDATE preferred_language=VALUES(preferred_language);

INSERT INTO books (title, author, language, category, price_buy, price_rent, stock_count)
VALUES
('Wings of Fire', 'A. P. J. Abdul Kalam', 'English', 'general', 299.00, 60.00, 10),
('Malgudi Days', 'R. K. Narayan', 'English', 'novels', 250.00, 50.00, 8),
('Chacha Chaudhary', 'Pran', 'Hindi', 'comics', 180.00, 35.00, 12),
('Engineering Mathematics', 'B. S. Grewal', 'English', 'academic', 650.00, 120.00, 6)
ON DUPLICATE KEY UPDATE stock_count=VALUES(stock_count);
