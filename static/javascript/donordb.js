document.addEventListener('DOMContentLoaded', function() {
    // Initialize empty arrays - data will come from database later
    let donations = [];
    let assignedRequests = [];
    
    // DOM Elements
    const donationModal = document.getElementById('donation-modal');
    const donationForm = document.getElementById('donation-form');
    const donationType = document.getElementById('donation-type');
    const amountGroup = document.getElementById('amount-group');
    const itemsGroup = document.getElementById('items-group');
    const amountInput = document.getElementById('amount');
    const itemsInput = document.getElementById('items');
    const requestSelect = document.getElementById('request-id');
    const notificationBadge = document.querySelector('.notification-badge');
    const logoutBtn = document.getElementById('logout-btn');
    const newDonationBtn = document.getElementById('new-donation-btn');
    const refreshDonationsBtn = document.getElementById('refresh-donations');

    // Completion modal elements
    const completionModal = document.getElementById('completionModal');
    const completionForm = document.getElementById('completionForm');
    const completionRequestId = document.getElementById('completionRequestId');
    const completionComment = document.getElementById('completionComment');



    // Initialize modal states
    if (completionModal) {
        completionModal.classList.remove('active');
    }
    if (completionForm) {
        completionForm.reset();
    }

    // Modal event handlers
    function handleCompletionModalClick(e) {
        if (e.target.classList.contains('btn-mark-completed')) {
            const requestId = e.target.dataset.requestId;
            if (!requestId) {
                console.error('Could not find request ID');
                return;
            }

            console.log('Opening completion modal for request:', requestId);
            completionRequestId.value = requestId;
            completionModal.classList.add('active');
        }
        
        // Close modal when clicking outside or on close button
        if (e.target.classList.contains('modal') || e.target.classList.contains('close-modal')) {
            const modal = e.target.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
                const form = modal.querySelector('form');
                if (form) form.reset();
            }
        }
    }

    // Handle completion form submission
    async function handleCompletionFormSubmit(e) {
        e.preventDefault();
        if (!completionForm) return;

        const comment = completionComment.value;
        const requestId = completionRequestId.value;

        try {
            const response = await fetch(`/mark_request_completed_by_supporter/${requestId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ comment: comment })
            });
            const data = await response.json();
            if (data.success) {
                alert(data.message);
                completionModal.classList.remove('active');
                refreshAllData();
            } else {
                alert('Error marking request as completed: ' + data.message);
            }
        } catch (error) {
            alert('Error marking request as completed');
        }
    }

    // Add toast notification function
    function showToast(message, type) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    // Modal event handlers
    function handleCompletionModalClick(e) {
        if (e.target.classList.contains('btn-mark-completed')) {
            const requestId = e.target.dataset.requestId;
            if (!requestId) {
                console.error('Could not find request ID');
                return;
            }

            console.log('Opening completion modal for request:', requestId);
            completionRequestId.value = requestId;
            completionModal.classList.add('active');
        }
        
        // Close modal when clicking outside or on close button
        if (e.target.classList.contains('modal') || e.target.classList.contains('close-modal')) {
            const modal = e.target.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
                const form = modal.querySelector('form');
                if (form) form.reset();
            }
        }
    }

    // Handle completion form submission
    async function handleCompletionFormSubmit(e) {
        e.preventDefault();
        if (!completionForm) return;

        const comment = completionComment.value;
        const requestId = completionRequestId.value;

        try {
            const response = await fetch(`/mark_request_completed_by_supporter/${requestId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ comment: comment })
            });
            const data = await response.json();
            if (data.success) {
                alert('Request marked as completed successfully!');
                completionModal.classList.remove('active');
                refreshAllData();
            } else {
                alert('Error marking request as completed: ' + data.message);
            }
        } catch (error) {
            alert('Error marking request as completed');
        }
    }

    // Event Listeners
    function setupEventListeners() {
        // Remove existing event listeners to prevent duplicates
        document.removeEventListener('click', handleCompletionModalClick);
        if (completionForm) {
            completionForm.removeEventListener('submit', handleCompletionFormSubmit);
        }

        // Add event listeners
        document.addEventListener('click', handleCompletionModalClick);
        if (completionForm) {
            completionForm.addEventListener('submit', handleCompletionFormSubmit);
        }

        // Initialize modal elements
        if (completionModal) {
            completionModal.classList.remove('active');
        }
        if (completionForm) {
            completionForm.reset();
        }

        // Debug: Check if event listeners are set
        console.log('Event listeners set:', {
            click: document.hasEventListeners('click'),
            formSubmit: completionForm && completionForm.hasEventListeners('submit')
        });
    }

    // Initialize the UI
    function initializeUI() {
        console.log('Initializing UI...');
        refreshAllData();
        setupEventListeners();
        updateNotificationBadge();
        console.log('UI initialization complete');
    }

    // Modal Functions
    function openDonationModal(requestId) {
        donationForm.reset();
        amountGroup.style.display = 'none';
        itemsGroup.style.display = 'none';
        donationModal.classList.add('active');

        // Debug: print requests data
        console.log('window.requests:', window.requests);

        // Populate the Associated Request dropdown
        requestSelect.innerHTML = '<option value="">Select request</option>';
        const requestsData = window.requests || [];
        requestsData.forEach(request => {
            const option = document.createElement('option');
            option.value = request.id;
            option.textContent = `#${request.id} - ${request.type} (${request.urgency})`;
            requestSelect.appendChild(option);
        });

        // If a requestId is provided, pre-select it
        if (requestId) {
            requestSelect.value = requestId;
        }
    }

    function closeDonationModal() {
        donationModal.classList.remove('active');
    }

    // Donation Type Handler
    function handleDonationTypeChange() {
        const type = this.value;
        amountGroup.style.display = type === 'money' ? 'block' : 'none';
        itemsGroup.style.display = type === 'money' ? 'none' : 'block';
    }

    // Logout Handler
    function handleLogout() {
        if (confirm('Are you sure you want to logout?')) {
            setTimeout(() => {
                window.location.href = '/logout';
            }, 300);
        }
    }

    // Notification Functions
    function updateNotificationBadge() {
        if (!notificationBadge) return;
        
        const unreadCount = document.querySelectorAll('.notification-item.unread').length;
        let badgeHtml = '<i class="fas fa-bell"></i>';
        
        if (unreadCount > 0) {
            badgeHtml += `<span class="notification-count">${unreadCount}</span>`;
        }
        
        notificationBadge.innerHTML = badgeHtml;
    }

    // Fetch functions
    function fetchDonations() {
        return fetch('/donor/get_donations')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    donations = data.donations || [];
                    renderDonations();
                    return true;
                } else {
                    return false;
                }
            })
            .catch(error => {
                return false;
            });
    }

    function fetchRequests() {
        return fetch('/donor/get_requests')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    window.requests = data.requests || [];
                    renderAssignedRequests();
                    return true;
                } else {
                    return false;
                }
            })
            .catch(error => {
                return false;
            });
    }

    function fetchNotifications() {
        return fetch('/donor/get_notifications')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    renderNotifications(data.notifications || []);
                    updateNotificationBadge();
                    return true;
                } else {
                    return false;
                }
            })
            .catch(error => {
                return false;
            });
    }

    // Render Functions
    function renderDonations() {
        console.log('Rendering donations:', donations);
        const tbody = document.querySelector('#donations-table tbody');
        if (!tbody) {
            console.error('Donations table body not found');
            return;
        }
        
        tbody.innerHTML = donations.length ? donations.map(donation => `
            <tr>
                <td>${donation.D_id || '--'}</td>
                <td><span class="donation-type">${donation.type || '--'}</span><br>${donation.amnt || '--'}</td>
                <td>${donation.R_id || '--'}</td>
                <td>${donation.time || '--'}</td>
                <td><span class="status status-${(donation.status || 'pending').toLowerCase()}">${donation.status || 'Pending'}</span></td>
                <td><span class="approval approval-${(donation.approval || 'pending').toLowerCase()}">${donation.approval || 'Pending'}</span></td>
                <td>
                    <button class="btn btn-outline btn-view-donation" data-id="${donation.D_id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                    ${donation.status && (donation.status === 'in-progress' || donation.status === 'completed')
                        ? `<button class="btn btn-info btn-completed" data-id="${donation.D_id}" disabled>
                            <i class="fas fa-check-circle"></i> Completed
                          </button>`
                        : `<button class="btn btn-success btn-mark-completed" data-request-id="${donation.R_id}">
                            <i class="fas fa-check-circle"></i> Mark Completed
                          </button>`
                    }
                </td>
            </tr>
        `).join('') : '<tr><td colspan="7" style="text-align:center;">No donations found</td></tr>';
    }

    function renderAssignedRequests() {
        console.log('Rendering assigned requests...');
        const tbody = document.querySelector('#requests-table tbody');
        if (!tbody) {
            console.error('Requests table body not found');
            return;
        }

        // Get requests data from the template
        const requestsData = window.requests || [];
        console.log('Requests data:', requestsData);
        
        tbody.innerHTML = requestsData.length ? requestsData.map(request => `
            <tr data-request-id="${request.id}">
                <td>${request.id || '--'}</td>
                <td>${request.type || '--'}</td>
                <td>${request.requester_name || '--'}</td>
                <td><span class="urgency urgency-${(request.urgency || '').toLowerCase()}">${request.urgency || '--'}</span></td>
                <td>${request.description || '--'}</td>
                <td>
                    <button class="btn btn-outline btn-view-request" data-id="${request.id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn btn-primary btn-make-donation" data-id="${request.id}">
                        <i class="fas fa-hand-holding-heart"></i> Donate
                    </button>
                </td>
            </tr>
        `).join('') : '<tr><td colspan="6" style="text-align:center;">No requests assigned</td></tr>';

        // Add event listeners for the buttons
        document.querySelectorAll('.btn-view-request').forEach(btn => {
            btn.addEventListener('click', function() {
                const requestId = this.getAttribute('data-id');
                viewRequestDetails(requestId);
            });
        });

        document.querySelectorAll('.btn-make-donation').forEach(btn => {
            btn.addEventListener('click', function() {
                const requestId = this.getAttribute('data-id');
                openDonationModal(requestId);
            });
        });
    }

    function viewRequestDetails(requestId) {
        // Convert requestId to number since it comes as a string from the data attribute
        requestId = parseInt(requestId);
        const request = window.requests.find(r => r.id === requestId);
        if (!request) {
            console.error('Request not found:', requestId);
            return;
        }

        // Create and show a modal with request details
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Request Details</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="request-details">
                        <p><strong>Request ID:</strong> ${request.id}</p>
                        <p><strong>Type:</strong> ${request.type}</p>
                        <p><strong>Requester:</strong> ${request.requester_name}</p>
                        <p><strong>Urgency:</strong> <span class="urgency urgency-${request.urgency.toLowerCase()}">${request.urgency}</span></p>
                        <p><strong>Location:</strong> ${request.location}</p>
                        <p><strong>Description:</strong> ${request.description}</p>
                        <p><strong>Assigned Date:</strong> ${request.assigned_date}</p>
                        <p><strong>Due Date:</strong> ${request.due_date || 'Not specified'}</p>
                        <p><strong>Status:</strong> <span class="status status-${request.assignment_status.toLowerCase()}">${request.assignment_status}</span></p>
                        <p><strong>Notes:</strong> ${request.assignment_notes || 'No notes'}</p>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Add close functionality
        modal.querySelector('.close-modal').addEventListener('click', () => {
            modal.remove();
        });
    }

    // Add a function to remove request from the table
    function removeRequestFromTable(requestId) {
        console.log('Removing request from table:', requestId);
        const requestRow = document.querySelector(`#requests-table tr[data-request-id="${requestId}"]`);
        if (requestRow) {
            requestRow.remove();
            console.log('Request removed from table');
            
            // Check if table is empty and show message if needed
            const tbody = document.querySelector('#requests-table tbody');
            if (tbody && tbody.children.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No requests assigned</td></tr>';
                console.log('Table is now empty, showing message');
            }
        } else {
            console.log('Request row not found in table');
        }
    }

    // Add a function to remove notification
    function removeNotification(requestId) {
        console.log('Removing notification:', requestId);
        const notificationItem = document.querySelector(`.notification-item[data-request-id="${requestId}"]`);
        if (notificationItem) {
            notificationItem.remove();
            console.log('Notification removed');
            
            // Check if notifications list is empty and show message if needed
            const notificationsList = document.querySelector('.notifications-list');
            if (notificationsList && notificationsList.children.length === 0) {
                notificationsList.innerHTML = '<div class="notification-item">No notifications</div>';
                console.log('Notifications list is now empty, showing message');
            }
            
            // Update notification badge
            updateNotificationBadge();
        } else {
            console.log('Notification item not found');
        }
    }

    // Add function to view donation details
    function viewDonationDetails(donationId) {
        console.log('Viewing donation details for ID:', donationId);
        const donation = donations.find(d => d.D_id === parseInt(donationId));
        if (!donation) {
            console.error('Donation not found:', donationId);
            return;
        }

        // Create and show a modal with donation details
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Donation Details</h3>
                    <button class="close-modal">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="donation-details">
                        <p><strong>Donation ID:</strong> ${donation.D_id}</p>
                        <p><strong>Type:</strong> ${donation.type}</p>
                        <p><strong>Amount:</strong> ${donation.amnt}</p>
                        <p><strong>Request ID:</strong> ${donation.R_id}</p>
                        <p><strong>Date:</strong> ${donation.time}</p>
                        <p><strong>Status:</strong> <span class="status status-${donation.status.toLowerCase()}">${donation.status}</span></p>
                        <p><strong>Approval:</strong> <span class="approval approval-${donation.approval.toLowerCase()}">${donation.approval}</span></p>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Add close functionality
        modal.querySelector('.close-modal').addEventListener('click', () => {
            modal.remove();
        });

        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    // Add function to render notifications
    function renderNotifications(notifications) {
        const notificationsList = document.querySelector('.notifications-list');
        if (!notificationsList) {
            console.error('Notifications list element not found');
            return;
        }

        if (!notifications || notifications.length === 0) {
            notificationsList.innerHTML = '<div class="notification-item">No notifications</div>';
            return;
        }

        notificationsList.innerHTML = notifications.map(notification => `
            <div class="notification-item ${notification.status === 'unread' ? 'unread' : ''}" 
                 data-request-id="${notification.request_id || ''}">
                <div class="notification-content">
                    <p>${notification.message}</p>
                    <small>${notification.time}</small>
                </div>
            </div>
        `).join('');
    }

    // Add function to refresh all data
    async function refreshAllData() {
        try {
            // Fetch all data in parallel
            const [donationsSuccess, requestsSuccess, notificationsSuccess] = await Promise.all([
                fetchDonations().catch(error => {
                    console.error('Error in fetchDonations:', error);
                    return false;
                }),
                fetchRequests().catch(error => {
                    console.error('Error in fetchRequests:', error);
                    return false;
                }),
                fetchNotifications().catch(error => {
                    console.error('Error in fetchNotifications:', error);
                    return false;
                })
            ]);

            // Check if all updates were successful
            if (donationsSuccess && requestsSuccess && notificationsSuccess) {
                console.log('All data refreshed successfully');
            } else {
                console.error('Some data failed to refresh:', {
                    donationsSuccess,
                    requestsSuccess,
                    notificationsSuccess
                });
                alert('Some data failed to refresh. Please try again.');
            }
        } catch (error) {
            console.error('Error refreshing data:', error);
            alert('Error refreshing data. Please try again.');
        }
    }

    // Event Listeners
    function setupEventListeners() {
        // Remove any existing interval
        if (window.refreshInterval) {
            clearInterval(window.refreshInterval);
        }

        // Modal events
        newDonationBtn.addEventListener('click', openDonationModal);
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', closeDonationModal);
        });

        // Form events
        donationType.addEventListener('change', handleDonationTypeChange);
        donationForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            console.log('Donation form submitted');

            // Gather form data
            const request_id = requestSelect.value;
            const type = donationType.value;
            const amount = amountInput.value;

            console.log('Form data:', { request_id, type, amount });

            // Basic validation
            if (!request_id || !type) {
                alert('Please select a request and donation type.');
                return;
            }

            try {
                console.log('Submitting donation...');
                const response = await fetch('/donor/submit_donation', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ request_id, type, amount })
                });
                const result = await response.json();
                console.log('Donation submission result:', result);
                
                if (result.success) {
                    alert('Donation submitted successfully');
                    closeDonationModal();

                    console.log('Deleting notification...');
                    // Delete the related notification
                    const deleteResponse = await fetch('/donor/delete_notification', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ request_id })
                    });
                    const deleteResult = await deleteResponse.json();
                    console.log('Notification deletion result:', deleteResult);

                    // Remove request and notification from UI
                    removeRequestFromTable(request_id);
                    removeNotification(request_id);

                    // Refresh all data to ensure UI is up to date
                    console.log('Refreshing all data...');
                    await refreshAllData();
                } else {
                    alert(result.message || 'Failed to submit donation');
                }
            } catch (err) {
                console.error('Error during donation submission:', err);
                alert('An error occurred while submitting your donation.');
            }
        });

        // Other events
        logoutBtn.addEventListener('click', handleLogout);
        refreshDonationsBtn.addEventListener('click', async function() {
            // Clear any existing refresh intervals
            if (window.refreshInterval) {
                clearInterval(window.refreshInterval);
            }
            
            try {
                await refreshAllData();
            } catch (error) {
                console.error('Error refreshing data:', error);
                showToast('Error refreshing data. Please try again.', 'error');
            }
        });

        // Notification click handler
        document.querySelector('.notifications-list').addEventListener('click', function(e) {
            const notificationItem = e.target.closest('.notification-item');
            if (notificationItem) {
                notificationItem.classList.remove('unread');
                updateNotificationBadge();
            }
        });

        // Add click handler for notification badge
        notificationBadge.addEventListener('click', function() {
            const notificationsSection = document.querySelector('.notifications-section');
            if (notificationsSection) {
                notificationsSection.scrollIntoView({ behavior: 'smooth' });
            }
        });

        // Add event delegation for donation buttons
        document.querySelector('#donations-table').addEventListener('click', function(e) {
            const viewButton = e.target.closest('.btn-view-donation');
            if (viewButton) {
                const donationId = viewButton.getAttribute('data-id');
                viewDonationDetails(donationId);
            }

        const completeButton = e.target.closest('.btn-mark-completed');
        if (completeButton) {
            const requestId = completeButton.getAttribute('data-request-id');
            const modal = document.getElementById('completionModal');
            const requestIdInput = document.getElementById('completionRequestId');
            
            console.log('Opening completion modal for request:', requestId);
            requestIdInput.value = requestId;
            modal.classList.add('active');
        }
        });

        // Modal event handlers
        const completionModal = document.getElementById('completionModal');
        const completionForm = document.getElementById('completionForm');
        const completionRequestId = document.getElementById('completionRequestId');
        const completionComment = document.getElementById('completionComment');

        // Handle completion form submission
        completionForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            const comment = completionComment.value;
            const requestId = completionRequestId.value;

            try {
                const response = await fetch(`/mark_request_completed_by_supporter/${requestId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ comment: comment })
                });
                const data = await response.json();
                if (data.success) {
                    alert('Request marked as completed successfully!');
                    completionModal.classList.remove('active');
                    refreshAllData();
                } else {
                    alert('Error marking request as completed: ' + data.message);
                }
            } catch (error) {
                alert('Error marking request as completed');
            }
        });

        // Add close modal functionality
        document.querySelectorAll('.close-modal').forEach(button => {
            button.addEventListener('click', function() {
                const modal = this.closest('.modal');
                if (modal) {
                    modal.classList.remove('active');
                }
            });
        });

        // Close modal when clicking outside
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', function(e) {
                if (e.target === this) {
                    this.classList.remove('active');
                }
            });
        });

        // Add toast notification function
        function showToast(message, type) {
            const toast = document.createElement('div');
            toast.className = `toast ${type}`;
            toast.textContent = message;
            document.body.appendChild(toast);
            
            setTimeout(() => {
                toast.remove();
            }, 3000);
        }

        // Auto-refresh
        setInterval(refreshAllData, 30000);


    }

    // Initialize the dashboard
    initializeUI();
});