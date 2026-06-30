document.addEventListener('DOMContentLoaded', function () {
    // DOM Elements
    const newRequestBtn = document.getElementById('new-request-btn');
    const requestModal = document.getElementById('new-request-modal');
    const closeModalBtns = document.querySelectorAll('.close-modal');
    const requestForm = document.getElementById('request-form');
    const refreshBtn = document.getElementById('refresh-requests');
    const requestsTable = document.getElementById('requests-table').querySelector('tbody');
    const notificationBadge = document.querySelector('.notification-badge');
    const notificationModal = document.getElementById('notificationModal');
    const notificationList = document.getElementById('notification-list');
    const viewModal = document.getElementById("view-modal");
    const viewModalContent = document.getElementById("request-details-content");
    const closeViewModalBtn = document.getElementById("close-view-modal");

    let helpRequests = [];
    let notifications = [];

     // --- Add this block for completed requests ---
    let completedRequests = [];
    const completedRequestDiv = document.getElementById("completed-request-data");
    if (completedRequestDiv) {
        completedRequests = JSON.parse(completedRequestDiv.dataset.completedRequests);
    }

    // Initialize the dashboard
    function initializeDashboard() {
        fetchRequests();
        fetchNotifications();
        updateNotificationBadge();
        renderCompletedRequests(); // Add this to render completed requests on load
    }
    
     // --- Add this function to render completed requests ---
    function renderCompletedRequests() {
        const tbody = document.getElementById("completed-requests-table-body");
        if (!tbody) return;
        tbody.innerHTML = "";
        if (!completedRequests.length) {
            tbody.innerHTML = '<tr><td colspan="8" class="no-requests">No completed requests found.</td></tr>';
            return;
        }
        completedRequests.forEach(request => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${request.id}</td>
                <td>${request.type}</td>
                <td>${request.time}</td>
                <td class="status-completed">${request.status}</td>
                <td>${request.assigned_to}</td>
                <td>${request.approval_status || "N/A"}</td>
                <td>${request.loc || "N/A"}</td>
                <td>
                    <button class="btn btn-outline view-request" data-id="${request.id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });

        // Add event listeners to view buttons in completed requests
        document.querySelectorAll('#completed-requests-table-body .view-request').forEach(btn => {
            btn.addEventListener('click', function() {
                const requestId = parseInt(this.getAttribute('data-id'));
                const request = completedRequests.find(req => req.id === requestId);

                if (request) {
                    viewModalContent.innerHTML = `
                        <div class="request-details">
                            <p><strong>Request ID:</strong> ${request.id}</p>
                            <p><strong>Type:</strong> ${request.type}</p>
                            <p><strong>Time:</strong> ${request.time}</p>
                            <p><strong>Status:</strong> <span class="status-completed">${request.status}</span></p>
                            <p><strong>Assigned To:</strong> ${request.assigned_to}</p>
                            <p><strong>Approval Status:</strong> ${request.approval_status || "N/A"}</p>
                            <p><strong>Urgency:</strong> ${request.urgency || "Not specified"}</p>
                            <p><strong>Location:</strong> ${request.loc || "N/A"}</p>
                            <p><strong>Details:</strong></p>
                            <div class="details-content">${request.details || "No details provided"}</div>
                        </div>
                    `;
                    viewModal.classList.add('active');
                }
            });
        });
    }

    

// Initial load of all requests
renderRequests("all");

    // Open Help Request Modal
    newRequestBtn.addEventListener('click', function () {
        requestModal.classList.add('active');
    });

    // Close Modals
    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const modal = btn.closest('.modal');
            if (modal) modal.classList.remove('active');        
        });
    });

    window.addEventListener('click', function (e) {
        if (e.target === requestModal) {
            requestModal.classList.remove('active');
        }
        if (e.target === viewModal) {
            viewModal.classList.remove('active');
        }
    });

    // Submit Help Request
    requestForm.addEventListener('submit', function (e) {
        e.preventDefault();

        const submitBtn = requestForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;

        const type = document.getElementById('request-type').value;
        const details = document.getElementById('request-details').value;
        const urgency = document.getElementById('urgency').value;
        const location = document.getElementById('request-location').value;

        const requestData = {
            type,
            des: details,
            urgency,
            loc: location
        };

        fetch('/submit_request', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData),
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert("Help request submitted successfully.");
                requestForm.reset();
                requestModal.classList.remove('active');
                fetchRequests();
            } else {
                alert("Error submitting the request. Please try again.");
            }
        })
        .catch(error => {
            console.error('Error submitting request:', error);
            alert('An error occurred. Please try again.');
        })
        .finally(() => {
            submitBtn.disabled = false;
        });
    });

    function fetchNotifications() {
        fetch('/get_notifications', {
            method: 'GET',
            credentials: 'include'
        })
        .then(res => res.json())
        .then(data => {
            if (!data.error) {
                notifications = data;
                renderNotifications();
                updateNotificationBadge();
            }
        })
        .catch(err => console.error("Notification error:", err));
    }

    function renderNotifications() {
        notificationList.innerHTML = '';
        
        if (notifications.length === 0) {
            notificationList.innerHTML = `
                <div class="notification-item">
                    <p>No notifications available.</p>
                </div>`;
            return;
        }

        notifications.forEach(notification => {
            const div = document.createElement('div');
            div.className = `notification-item ${notification.status === 'unread' ? 'unread' : ''}`;
            div.innerHTML = `
                <div class="notification-content">
                    <p class="notification-message">${notification.msg}</p>
                    <small class="notification-time">${notification.time}</small>
                </div>
            `;
            notificationList.appendChild(div);
        });
    }

    function updateNotificationBadge() {
        const unreadCount = notifications.filter(n => n.status === 'unread').length;
        notificationBadge.textContent = unreadCount > 0 ? unreadCount : '';
        notificationBadge.style.display = unreadCount > 0 ? 'block' : 'none';
    }

    function fetchRequests() {
        const requestData = document.getElementById('request-data');
        if (requestData) {
            helpRequests = JSON.parse(requestData.dataset.requests);
            renderRequests();
        }
    }

    function renderRequests() {
        requestsTable.innerHTML = '';

        if (!helpRequests || helpRequests.length === 0) {
            requestsTable.innerHTML = `
                <tr>
                    <td colspan="8" class="no-requests">
                        No requests found. Click "New Help Request" to create one.
                    </td>
                </tr>`;
            return;
        }

        helpRequests.forEach(request => {
            const row = document.createElement('tr');
            
            const statusClass = getStatusClass(request.status);
            const approvalClass = getStatusClass(request.approval_status);

            // Assigned To column: pill badge for Not Assigned
            const assignedToCell =
                request.assigned_to === "Not Assigned"
                    ? '<span class="not-assigned">Not Assigned</span>'
                    : request.assigned_to;

            row.innerHTML = `
                <td>${request.id}</td>
                <td>${request.type}</td>
                <td>${request.time}</td>
                <td class="${statusClass}">${request.status}</td>
                <td>${assignedToCell}</td>
                <td class="${approvalClass}">${request.approval_status || "Pending"}</td>
                <td>${request.loc || "N/A"}</td>
                <td>
                    <button class="btn btn-outline view-request" data-id="${request.id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                </td>
            `;
            requestsTable.appendChild(row);
        });

        // Add event listeners to view buttons
        document.querySelectorAll('.view-request').forEach(btn => {
            btn.addEventListener('click', function() {
                const requestId = parseInt(this.getAttribute('data-id'));
                const request = helpRequests.find(req => req.id === requestId);

                if (request) {
                    viewModalContent.innerHTML = `
                        <div class="request-details">
                            <p><strong>Request ID:</strong> ${request.id}</p>
                            <p><strong>Type:</strong> ${request.type}</p>
                            <p><strong>Time:</strong> ${request.time}</p>
                            <p><strong>Status:</strong> <span class="${getStatusClass(request.status)}">${request.status}</span></p>
                            <p><strong>Assigned To:</strong> ${{
                                true: '<span class="not-assigned">Not Assigned</span>',
                                false: request.assigned_to
                            }[request.assigned_to === "Not Assigned"]}</p>
                            <p><strong>Approval Status:</strong> <span class="${getStatusClass(request.approval_status)}">${request.approval_status || "Pending"}</span></p>
                            <p><strong>Urgency:</strong> ${request.urgency || "Not specified"}</p>
                            <p><strong>Location:</strong> ${request.loc || "N/A"}</p>
                            <p><strong>Details:</strong></p>
                            <div class="details-content">${request.details || "No details provided"}</div>
                        </div>
                    `;
                    viewModal.classList.add('active');
                }
            });
        });
    }

    function getStatusClass(status) {
        status = (status || '').toLowerCase();
        switch (status) {
            case 'approved':
                return 'status-approved';
            case 'pending':
                return 'status-pending';
            case 'assigned':
                return 'status-assigned';
            case 'completed':
                return 'status-completed';
            case 'rejected':
                return 'status-rejected';
            default:
                return 'status-pending';
        }
    }

    // Notification Modal Toggle
    const notificationIcon = document.getElementById("notificationIcon");
    const closeNotificationModalBtn = document.getElementById("closeNotificationModal");

    notificationIcon.addEventListener('click', () => {
        notificationModal.classList.add('active');
        fetchNotifications();
    });

    closeNotificationModalBtn.addEventListener('click', () => {
        notificationModal.classList.remove('active');
    });

    // Initialize the dashboard
    initializeDashboard();

    // Add refresh button functionality
    refreshBtn.addEventListener('click', async function() {
        try {
            // Show loading state
            const originalText = refreshBtn.innerHTML;
            refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Refreshing...';
            refreshBtn.disabled = true;

            // Fetch fresh data
            const response = await fetch('/get_requests');
            const data = await response.json();
            
            if (data) {
                helpRequests = data;
                renderRequests();
                console.log('Requests refreshed successfully');
                console.log('Requests data received:', data);
            } else {
                console.error('Failed to refresh requests');
                alert('Failed to refresh requests. Please try again.');
            }
        } catch (error) {
            console.error('Error refreshing requests:', error);
            alert('Error refreshing requests. Please try again.');
        } finally {
            // Restore button state
            refreshBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Refresh';
            refreshBtn.disabled = false;
        }
    });

    // View Modal Close Button
    if (closeViewModalBtn) {
        closeViewModalBtn.addEventListener('click', function () {
            viewModal.classList.remove('active');
        });
    }

    // Logout Button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
            if (confirm('Are you sure you want to logout?')) {
                alert('You have been logged out');
                window.location.href = '/logout';
            }
        });
    }

    document.addEventListener('click', function(e) {
        const completeBtn = e.target.closest('.btn-complete');
        if (completeBtn) {
            const requestId = parseInt(completeBtn.getAttribute('data-id'));
            if (confirm(`Are you sure you want to mark request #${requestId} as completed?`)) {
                fetch(`/admin_verify_and_complete_request/${requestId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        // --- Move from helpRequests to completedRequests ---
                        const idx = helpRequests.findIndex(r => r.id == requestId);
                        if (idx !== -1) {
                            helpRequests[idx].status = "completed";
                            completedRequests.push(helpRequests[idx]);
                            helpRequests.splice(idx, 1);
                            renderRequests();
                            renderCompletedRequests();
                        }
                        alert(data.message || 'Request marked as completed!');
                    } else {
                        alert(data.message || 'Failed to mark as completed.');
                    }
                })
                .catch(err => {
                    alert('An error occurred while marking as completed.');
                    console.error(err);
                });
            }
        }
    });
});