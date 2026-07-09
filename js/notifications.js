// Follow-up Notification Manager for CRM

class CRMNotificationManager {
  constructor() {
    this.permissionGranted = false;
    this.notifiedLeads = new Set(); // Keep track of leads notified in this session
    this.timerId = null;
    
    // Check initial permission state
    if ('Notification' in window) {
      this.permissionGranted = Notification.permission === 'granted';
    }
  }

  // Request browser notification permissions
  async requestPermission() {
    if (!('Notification' in window)) {
      console.warn('This browser does not support system notifications.');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      this.permissionGranted = permission === 'granted';
      return this.permissionGranted;
    } catch (e) {
      console.error('Error requesting notification permission:', e);
      return false;
    }
  }

  // Trigger browser notification
  show(title, options = {}) {
    if (!this.permissionGranted) {
      console.log('Notification permission not granted. Message:', title, options);
      return null;
    }

    const defaultOptions = {
      icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%232563EB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>',
      requireInteraction: true // Keep the notification visible until user clicks or dismisses it
    };

    try {
      const notification = new Notification(title, { ...defaultOptions, ...options });
      
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      
      return notification;
    } catch (e) {
      console.error('Failed to trigger desktop notification:', e);
      return null;
    }
  }

  // Start polling lead database to check for follow-up reminders
  startMonitoring(getLeadsCallback) {
    if (this.timerId) {
      clearInterval(this.timerId);
    }

    // Run every 20 seconds
    this.timerId = setInterval(() => {
      this.checkFollowUps(getLeadsCallback);
    }, 20000);

    // Initial run
    this.checkFollowUps(getLeadsCallback);
  }

  stopMonitoring() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  // Check leads and trigger notifications for due follow-ups
  checkFollowUps(getLeadsCallback) {
    if (typeof getLeadsCallback !== 'function') return;

    const leads = getLeadsCallback();
    const now = new Date();
    
    leads.forEach(lead => {
      if (!lead.nextFollowUp) return;

      const followUpTime = new Date(lead.nextFollowUp);
      
      // Calculate time difference in minutes
      const diffMs = now - followUpTime;
      const diffMinutes = diffMs / 60000;

      // Notify if the follow-up time is due (within last 30 minutes) and not yet notified this session
      if (diffMinutes >= 0 && diffMinutes <= 30) {
        const uniqueKey = `${lead.id}-${lead.nextFollowUp}`;
        
        if (!this.notifiedLeads.has(uniqueKey)) {
          this.notifiedLeads.add(uniqueKey);
          
          this.show(`Follow-up Due: ${lead.name}`, {
            body: `Campaign: ${lead.campaign || 'Meta Ads'}\nPhone: ${lead.phone || 'N/A'}\nNote: ${lead.notes || 'No notes'}`,
            tag: lead.id
          });

          // Dispatch a custom event to notify the UI (e.g. to play a chime or update alerts)
          const event = new CustomEvent('crm-followup-trigger', { detail: lead });
          window.dispatchEvent(event);
        }
      }
    });
  }

  // Quick test notification
  testNotification() {
    if (!this.permissionGranted) {
      alert('Please enable notification permissions in your browser first.');
      return;
    }
    this.show('CRM Notification Active', {
      body: 'This is a test notification. Follow-up alerts will display like this.'
    });
  }
}

// Export as a global class or singleton
window.notificationsManager = new CRMNotificationManager();
