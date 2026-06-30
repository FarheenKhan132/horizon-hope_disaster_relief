document.addEventListener('DOMContentLoaded', function() {
    // Initialize modals
    const statusModal = document.getElementById('status-modal');
    const availabilityModal = document.getElementById('availability-modal');

    // View Details Button
    document.querySelectorAll('.view-details-btn').forEach(button => {
        button.addEventListener('click', function() {
            const requestId = this.getAttribute('data-id');
            fetchRequestDetails(requestId);
        });
    });

    // Accept Request Button
    document.querySelectorAll('.accept-btn').forEach(button => {
        button.addEventListener('click', function() {
            const requestId = this.getAttribute('data-id');
            if (confirm('Are you sure you want to accept this request?')) {
                updateRequestStatus(requestId, 'accepted');
            }
        });
    });

    // Reject Request Button
    document.querySelectorAll('.reject-btn').forEach(button => {
        button.addEventListener('click', function() {
            const requestId = this.getAttribute('data-id');
            if (confirm('Are you sure you want to reject this request?')) {
                updateRequestStatus(requestId, 'rejected');
            }
        });
    });

    // Close Modal Buttons
    document.querySelectorAll('.close-modal').forEach(button => {
        button.addEventListener('click', function() {
            const modal = this.closest('.modal');
            modal.classList.remove('active');
        });
    });

    // Close modal when clicking outside
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });

    // Logout Button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            if (confirm('Are you sure you want to log out?')) {
                window.location.href = '/logout';
            }
        });
    }

    // Refresh Button
    const refreshBtn = document.getElementById('refresh-requests');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', function() {
            window.location.reload();
        });
    }

    // Availability Button
    const availabilityBtn = document.getElementById('availability-btn');
    if (availabilityBtn) {
        availabilityBtn.addEventListener('click', function() {
            availabilityModal.classList.add('active');
        });
    }

    // Availability Form Submit
    const availabilityForm = document.getElementById('availability-form');
    if (availabilityForm) {
        availabilityForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const availabilityData = {
                days: Array.from(document.querySelectorAll('[name="day"]:checked')).map(el => el.value),
                startTime: document.getElementById('available-start').value,
                endTime: document.getElementById('available-end').value
            };

            // Send availability data to server
            fetch('/volunteer/update_availability', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(availabilityData)
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    availabilityModal.classList.remove('active');
                    alert('Availability updated successfully!');
                } else {
                    alert(data.message || 'Error updating availability');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error updating availability');
            });
        });
    }

    // Notification Badge Count Logic
    const notificationBadge = document.querySelector('.notification-badge');
    const notificationsList = document.querySelector('.notifications-list');
    
    function updateNotificationBadge() {
        // Find unread notifications
        let unreadCount = 0;
        if (notificationsList) {
            unreadCount = notificationsList.querySelectorAll('.notification-item.unread').length;
        }
        // Remove any existing badge
        let badge = notificationBadge.querySelector('.badge');
        if (badge) badge.remove();
        // Add badge if there are unread notifications
        if (unreadCount > 0) {
            badge = document.createElement('span');
            badge.className = 'badge';
            badge.textContent = unreadCount;
            notificationBadge.appendChild(badge);
        }
    }

    updateNotificationBadge();

    // Optionally, update badge when notifications are clicked/read
    if (notificationsList) {
        notificationsList.addEventListener('click', function(e) {
            const item = e.target.closest('.notification-item.unread');
            if (item) {
                item.classList.remove('unread');
                updateNotificationBadge();
            }
        });
    }

    // Add click handler for notification badge to scroll to notifications section
    if (notificationBadge) {
        notificationBadge.addEventListener('click', function() {
            const notificationsSection = document.querySelector('.notifications-section');
            if (notificationsSection) {
                notificationsSection.scrollIntoView({ behavior: 'smooth' });
            }
        });
    }

    // Handle completion modal
    document.addEventListener('click', function(e) {
        if (e.target.closest('.btn-mark-completed')) {
            const requestId = e.target.closest('.btn-mark-completed').dataset.id;
            const modal = document.getElementById('completionModal');
            const requestIdInput = document.getElementById('completionRequestId');
            
            console.log('Opening completion modal for request:', requestId);
            requestIdInput.value = requestId;
            modal.classList.add('active');
        }
    });

    // Handle completion form submission
    document.getElementById('completionForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const requestId = document.getElementById('completionRequestId').value;
        const comment = document.getElementById('completionComment').value;
        
        if (!requestId || !comment) {
            alert('Please provide both request ID and completion details');
            return;
        }
        
        try {
            console.log('Attempting to mark request as completed:', requestId);
            const response = await fetch(`/mark_request_completed_by_supporter/${requestId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            });
            
            console.log('Response status:', response.status);
            
            const data = await response.json();
            console.log('Completion response:', data);
            
            if (!response.ok) {
                console.error('HTTP error:', response.status, response.statusText);
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            if (data.success) {
                alert(data.message);
                // Refresh the page to show updated status
                window.location.reload();
            } else {
                console.error('Server returned error:', data);
                alert(data.message || data.error || 'Failed to mark request as completed');
            }
        } catch (error) {
            console.error('Error marking request as completed:', error);
            alert('Failed to mark request as completed. Please check the console for more details.');
        }
        
        // Close modal and reset form
        const modal = document.getElementById('completionModal');
        modal.classList.remove('active');
        this.reset();
    });

    // Close modal when clicking outside or on close button
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal') || e.target.classList.contains('close-modal')) {
            const modal = e.target.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
                const form = modal.querySelector('form');
                if (form) form.reset();
            }
        }
    });
});

// Function to fetch request details
function fetchRequestDetails(requestId) {
    fetch(`/volunteer/request/${requestId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showRequestDetails(data.request);
            } else {
                alert('Error fetching request details');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error fetching request details');
        });
}

// Function to show request details in a modal
function showRequestDetails(request) {
    const modal = document.getElementById('status-modal');
    const modalContent = modal.querySelector('.modal-content');
    
    // Update modal content
    modalContent.innerHTML = `
        <div class="modal-header">
            <h3>Request Details</h3>
            <button class="close-modal">&times;</button>
        </div>
        <div class="modal-body">
            <div class="request-details">
                <p><strong>Request ID:</strong> ${request.id}</p>
                <p><strong>Type:</strong> ${request.type}</p>
                <p><strong>Requester:</strong> ${request.requester_name}</p>
                <p><strong>Location:</strong> ${request.location}</p>
                <p><strong>Description:</strong> ${request.description}</p>
                <p><strong>Urgency:</strong> ${request.urgency}</p>
                <p><strong>Status:</strong> ${request.assignment_status}</p>
                <p><strong>Assigned Date:</strong> ${request.assigned_date}</p>
                ${request.assignment_notes ? `<p><strong>Notes:</strong> ${request.assignment_notes}</p>` : ''}
            </div>
        </div>
    `;

    // Add event listener to close button
    const closeButton = modalContent.querySelector('.close-modal');
    closeButton.addEventListener('click', () => {
        modal.classList.remove('active');
    });

    // Show modal
    modal.classList.add('active');
}

// Function to update request status (accept/reject)
function updateRequestStatus(requestId, status) {
    fetch('/volunteer/update-status', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            request_id: requestId,
            status: status,
            details: status === 'accepted' ? 'Volunteer has accepted the request' : 'Volunteer has rejected the request'
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert(status === 'accepted' ? 'Request accepted successfully' : 'Request rejected successfully');
            window.location.reload();
        } else {
            alert(data.message || 'Error updating request status');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error updating request status');
    });
}