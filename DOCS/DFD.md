# Data Flow Diagrams (DFD) - TravelBus Elite

This document outlines the Data Flow Diagrams for the TravelBus Elite platform, detailing how data is processed, stored, and communicated between entities.

---

## DFD Level 1: System Overview
The Level 1 DFD breaks down the system into major functional processes that interact with external entities and data stores.

```mermaid
graph TD
    %% External Entities
    User((User/Passenger))
    Admin((Admin))
    PaymentGW((Razorpay))
    EmailSvc((Resend))
    SMSSvc((Twilio))

    %% Processes
    P1[1.0 Account Management]
    P2[2.0 Search & Route Discovery]
    P3[3.0 Booking & Reservation]
    P4[4.0 Payment Processing]
    P5[5.0 Alerts & Communications]
    P6[6.0 Admin Management]

    %% Data Stores
    D1[(Users DB)]
    D2[(Buses/Routes DB)]
    D3[(Bookings DB)]
    D4[(Coupons/Notifications DB)]

    %% Connections
    User -->|Credentials| P1
    P1 <-->|User Data| D1
    P1 -->|Auth Status| User

    User -->|Search Query| P2
    P2 <-->|Bus/Route Data| D2
    P2 -->|Search Results| User

    User -->|Seat Selection/Passenger Info| P3
    P3 <-->|Seat Status/Temporary Lock| D2
    P3 <-->|Current Booking Info| D3
    P3 -->|Booking ID| P4

    P4 <-->|Payment Token/Verify| PaymentGW
    P4 -->|Transaction Status| D3
    P4 -->|Confirm Trigger| P5

    P5 -->|Email Ticket| EmailSvc
    P5 -->|SMS Confirmation| SMSSvc
    P5 -->|Internal Notif| D4
    P5 -->|Confirmation UI| User

    Admin -->|Dashboard Access/Manage| P6
    P6 <-->|System Config/Data| D1
    P6 <-->|System Config/Data| D2
    P6 <-->|System Config/Data| D3
    P6 <-->|System Config/Data| D4
```

---

## DFD Level 2: Process Decompositions

### 2.1 Process 1.0: Account Management (Sub-components)
Exploding the User Management lifecycle.

```mermaid
graph LR
    User((User))
    P11[1.1 User Registration]
    P12[1.2 User Authentication]
    P13[1.3 Profile Management]
    D1[(Users DB)]

    User -->|Register Details| P11
    P11 -->|Store Info| D1
    
    User -->|Login Credentials| P12
    P12 <-->|Verify| D1
    P12 -->|JWT Session| User

    User -->|Update Profile/Avatar| P13
    P13 <-->|Sync| D1
```

### 2.2 Process 2.0: Search & Route Discovery (Sub-components)
Exploding the search and filtering logic.

```mermaid
graph LR
    User((User))
    P21[2.1 Search Filtering]
    P22[2.2 Route Mapping]
    P23[2.3 Seat Availability Check]
    D2[(Buses/Routes DB)]

    User -->|CityPairs/Date| P21
    P21 <-->|Query| D2
    
    P21 -->|Matched Routes| P22
    P22 <-->|Geography Data| D2
    
    User -->|Select Bus| P23
    P23 <-->|Live Seat Status| D2
    P23 -->|Available Seats| User
```

### 2.3 Process 3.0: Booking & Reservation (Sub-components)
Exploding the complex booking flow.

```mermaid
graph LR
    User((User))
    P31[3.1 Seat Selection & Locking]
    P32[3.2 Coupon Validation]
    P33[3.3 Passenger Detail Entry]
    D3[(Bookings DB)]
    D2[(Routes DB)]
    D4[(Coupons DB)]

    User -->|Click Seats| P31
    P31 -->|Temporary Lock| D2
    
    User -->|Apply Code| P32
    P32 <-->|Verify Code| D4
    P32 -->|Discounted Fare| User

    User -->|Submit Passenger Info| P33
    P33 -->|Draft Booking| D3
```

### 2.4 Process 4.0: Payment Processing (Sub-components)
Exploding the interaction with Payment Gateway.

```mermaid
graph LR
    User((User))
    PGW((Razorpay))
    P41[4.1 Initialize Order]
    P42[4.2 Verify Signature]
    P43[4.3 Update Transaction Status]
    D3[(Bookings DB)]

    P41 <-->|Create Order| PGW
    P41 -->|Order ID| User
    
    User -->|Payment Success Data| P42
    P42 <-->|Secret Verify| PGW
    
    P42 -->|Valid/Invalid| P43
    P43 -->|Set 'Paid'| D3
```

### 2.5 Process 5.0: Alerts & Communications (Sub-components)
Exploding the notification and confirmation pipeline.

```mermaid
graph LR
    P4[Process 4.0 Status]
    P51[5.1 Ticket Generation]
    P52[5.2 SMS/Email Dispatch]
    P53[5.3 In-App Notification]
    EmailSvc((Resend))
    SMSSvc((Twilio))
    D4[(Notifications DB)]
    User((User))

    P4 -->|Payment Confirmed| P51
    P51 -->|Ticket Data| P52
    P52 -->|Send| EmailSvc
    P52 -->|Send| SMSSvc
    
    P51 -->|Alert Message| P53
    P53 -->|Push Store| D4
    P53 -->|Confirm Display| User
```

### 2.6 Process 6.0: Admin Management (Sub-components)
Exploding administrative control over the platform.

```mermaid
graph LR
    Admin((Admin))
    P61[6.1 Inventory Management]
    P62[6.2 Revenue Analytics]
    P63[6.3 User Moderation]
    D1[(Users DB)]
    D2[(Buses/Routes DB)]
    D3[(Bookings DB)]

    Admin -->|Add/Edit Bus/Route| P61
    P61 <-->|CRUD Ops| D2
    
    Admin -->|View Trends| P62
    P62 <-->|Aggregation| D3
    
    Admin -->|Ban/Review User| P63
    P63 <-->|Update Status| D1
```
