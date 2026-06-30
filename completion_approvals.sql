CREATE TABLE IF NOT EXISTS completion_approvals (
    CA_id INT PRIMARY KEY AUTO_INCREMENT,
    R_id INT NOT NULL,
    U_id INT NOT NULL,
    role VARCHAR(20) NOT NULL,
    approved_at DATETIME NOT NULL,
    FOREIGN KEY (R_id) REFERENCES helprequests(R_id) ON DELETE CASCADE,
    FOREIGN KEY (U_id) REFERENCES user(U_id) ON DELETE CASCADE,
    UNIQUE KEY unique_approval (R_id, U_id)
); 