# AR Photo Frame – MVP Problem Statement & Technical Requirements

**Project:** AR Photo Frame – Website Scanner Prototype  
**Version:** 1.0  
**Project stage:** Business model testing / MVP  
**Primary objective:** Build a browser-based augmented reality scanner that recognises multiple registered physical photographs and plays their individually associated videos.

---

# 1. Project Overview

AR Photo Frame is a web-based augmented reality experience that transforms ordinary printed photographs into interactive memories.

An administrator uploads a photograph and its corresponding video through a private admin panel. The system registers the photograph as an image-recognition target and associates it with the uploaded video.

A customer scans a QR sticker placed on the backside of the photo frame. The QR code redirects the customer to the AR Photo Frame scanner website.

After the website opens, the customer points their phone camera at the front of the physical photograph. The AR engine recognises the photograph, retrieves its associated video and displays the video across the entire photograph.

The video must remain aligned with the physical photograph as the customer moves their phone.

The system must support multiple registered photographs, with each photograph playing its own associated video.

# 2. Problem Statement

Traditional printed photographs preserve memories visually but cannot reproduce the actual movement, voices and sounds associated with those memories.

Customers may have meaningful videos associated with their photographs, but there is no simple way to connect these videos to physical photographs and replay them through a normal smartphone camera.

The proposed system solves this problem by developing a browser-based AR image recognition engine.

The platform will:

1. Allow an administrator to upload photographs and corresponding videos.
2. Register each photograph as a unique image-recognition target.
3. Maintain an association between each registered photograph and its video.
4. Allow customers to open the scanner through a website.
5. Recognise the physical photograph through the phone camera.
6. Automatically display its associated video across the full photograph.
7. Maintain video alignment while the phone camera moves.

The first version will focus exclusively on proving that this experience works reliably with real printed photographs.

# 3. Project Objectives

The MVP must achieve the following:

- Build a Google Lens-like scanning experience inside a website.
- Provide browser camera access without requiring an app installation.
- Recognise multiple different registered photographs.
- Link each photograph to its correct video.
- Display video across the full photograph.
- Track the photograph while the phone moves.
- Play the original video's audio.
- Provide a private admin login.
- Allow manual photograph and video uploads.
- Allow the administrator to activate or deactivate registered photo-video pairs.
- Use QR stickers only to redirect customers to the scanner website.

# 4. User Roles

## 4.1 Administrator

The administrator is the owner/operator of the platform.

The administrator must be able to:

- Log in securely.
- Upload a photograph.
- Upload its corresponding video.
- Give the photo-video pair a name or reference.
- Register the photograph with the AR engine.
- Publish the AR experience.
- View all registered photo-video pairs.
- Preview the uploaded photograph and video.
- Replace an associated video.
- Deactivate an AR experience.
- Delete an AR experience when appropriate.

Only authorised administrators can access the upload and management panel.

## 4.2 Customer

The customer does not need an account for the initial MVP.

The customer must be able to:

- Scan the QR sticker on the backside of the frame.
- Open the scanner website.
- Allow camera access.
- Point the camera at the front of the photograph.
- Have the system recognise the photograph.
- Automatically view the associated video.
- Hear the video's original audio.
- Stop or replay the video if needed.

No customer registration or login is required in this version.

# 5. Core System Workflow

## 5.1 Administrator Workflow

1. Administrator opens the website's admin login page.
2. Administrator enters credentials.
3. Admin dashboard opens.
4. Administrator selects Add New AR Photo.
5. Uploads one photograph.
6. Uploads its corresponding video.
7. System validates both files.
8. System processes the photograph into an image-recognition target.
9. System stores the video and creates a unique association.
10. Administrator previews the photo-video pair.
11. Administrator publishes the AR experience.

Once published, the photograph becomes recognisable by the customer-facing scanner.

## 5.2 Customer Workflow

1. Customer receives the physical AR photo frame.
2. Customer scans the QR sticker on the back.
3. QR redirects to the AR Photo Frame scanner website.
4. Customer taps Start Scanning.
5. Website requests camera permission.
6. Customer points the camera at the front of the photograph.
7. AR engine recognises the photograph.
8. System identifies its corresponding video.
9. Video appears across the entire photograph.
10. Original audio plays.
11. Video remains aligned while the phone moves.

**QR code responsibility:** Website redirection only.

**Image recognition responsibility:** Identify the photograph and select the correct video.

These are two separate operations.

# 6. Core AR Engine Requirements

The AR engine is the most important component of this project.

## 6.1 Multiple Image Recognition

The scanner must support multiple registered photographs.

Example:

| Registered photograph | Unique target ID | Associated video |
|---|---|---|
| Photograph A | IMG001 | Video A |
| Photograph B | IMG002 | Video B |
| Photograph C | IMG003 | Video C |
| Photograph D | IMG004 | Video D |
| Photograph E | IMG005 | Video E |

When the camera recognises Photograph C, the system must retrieve Video C.

The system must never play a video associated with a different photograph.

## 6.2 Image Recognition

The AR engine must:

- Detect registered photographs through the camera.
- Recognise the correct image target.
- Identify its unique target ID.
- Retrieve the correct video association.
- Handle changes in camera position.
- Reacquire a target after temporary tracking loss.
- Display an appropriate message when the image is not recognised.

## 6.3 Video Display

The video must:

- Cover the full photograph.
- Maintain the photograph's aspect ratio.
- Stay within the photograph's boundaries.
- Follow the photograph's position and orientation.
- Remain visually stable while the phone moves.
- Play its original audio.
- Support replay and stopping.

The video must not appear as a floating rectangle in front of the camera or spill outside the photograph.

## 6.4 Tracking

The system must track the photograph's position and orientation.

For example:

- If the phone moves left, the video remains attached to the photograph.
- If the phone moves right, the video follows the photograph.
- If the phone moves closer, the video scales accordingly.
- If the phone moves away, the video scales accordingly.
- If tracking is lost, the video should pause or disappear gracefully and resume when the photograph is recognised again.

## 6.5 Audio

The original video's audio must be preserved.

Browser autoplay restrictions may prevent audio from starting without a user interaction. Therefore, the scanning page must provide an initial Start Scanning or Enable Audio interaction where required.

# 7. Photograph and Video Upload Requirements

## 7.1 Photograph Upload

The admin panel must accept common image formats:

- JPG
- JPEG
- PNG
- HEIC, if supported by the processing pipeline

The uploaded photograph will be used as the reference image for recognition.

The system should retain the original image and generate any required processing version separately.

## 7.2 Video Upload

The admin panel must accept common video formats, such as:

- MP4
- MOV

The system may convert uploaded videos into a browser-compatible playback format.

Original audio must be preserved during processing.

## 7.3 Photo-Video Association

Every uploaded photograph must be associated with exactly one active video in this MVP.

Example:

```text
AR Experience: Wedding Memory

Target ID: IMG001

Original Photo:
wedding_photo.jpg

Original Video:
wedding_video.mp4

Status:
Active
```

Uploading a new photo-video pair must create a separate AR experience.

Replacing a video must not accidentally change the association of other photographs.

# 8. Admin Panel Requirements

The initial admin panel should be simple.

### Admin screens

**A. Login**

- Username/email
- Password
- Secure authentication

**B. Dashboard**

- Total registered photographs
- Total active AR experiences
- Total inactive experiences
- Add new AR experience

**C. Upload page**

- Experience name
- Photo upload
- Video upload
- Preview
- Register image target
- Publish button

**D. Experience management**

- View all registered photographs
- View associated videos
- Activate/deactivate
- Replace video
- Delete experience

A complicated analytics dashboard is not required.

# 9. QR Code Requirements

QR codes are optional entry-point shortcuts.

For the MVP, the QR sticker should contain a website URL, for example:

`https://yourdomain.in/scan`

When the customer scans the sticker, the website opens.

The QR code must not:

- Identify the photograph.
- Store the video URL.
- Contain the image target ID.
- Replace the image-recognition engine.

The scanner must independently identify the photograph through its visual features.

A generic QR sticker can be used for multiple frames.

# 10. Proposed Technical Architecture

## Frontend

**React**

Responsibilities:

- Home page
- Scanner page
- Camera permission
- AR display
- Admin login
- Admin dashboard
- Upload forms

## AR Engine

**MindAR.js + Three.js**

MindAR.js is the proposed initial image-tracking engine.

Responsibilities:

- Recognise registered image targets.
- Track the recognised photograph.
- Provide target position and orientation.
- Attach video content to the recognised image.

Three.js will be used to render the video as a visual surface attached to the target.

The video surface must match the photograph's aspect ratio.

## Video Playback

**HTML5 Video**

Responsibilities:

- Load the associated video.
- Play and pause.
- Preserve audio.
- Handle playback errors.
- Support browser-compatible video formats.

The video can be used as a texture in the AR rendering scene.

## Backend

**Python FastAPI** or Supabase-backed application services.

Responsibilities:

- Admin authentication.
- Photograph and video records.
- Photo-video associations.
- Media metadata.
- Target registration records.
- Experience activation status.

## Database

**PostgreSQL / Supabase**

Proposed core tables:

| Table | Purpose |
|---|---|
| `admins` | Admin accounts |
| `ar_experiences` | Experience details and status |
| `photos` | Uploaded photographs |
| `videos` | Uploaded videos |
| `ar_targets` | Image target registration |
| `media_associations` | Photograph-to-video relationship |

## Storage

**Supabase Storage or compatible cloud object storage**

Stores:

- Original photographs.
- Processed image targets.
- Original videos.
- Processed videos.
- Thumbnails.

Private storage should be used for uploaded media, with controlled access to published videos.

# 11. How Photograph Identification Will Work

This is a critical technical requirement.

When an administrator uploads a photograph:

1. The image is validated.
2. The image is processed by the image-target generation engine.
3. A unique target ID is assigned.
4. The target is registered in the AR recognition catalogue.
5. The target ID is associated with the video record.
6. The experience is published.

When a customer scans a photograph:

1. Camera captures the image.
2. AR engine compares it against registered targets.
3. Engine identifies a matching target.
4. System receives the target ID.
5. Backend or local target mapping identifies the associated video.
6. Video is loaded.
7. Video is displayed on the tracked photograph.

**Important implementation detail:** MindAR uses compiled image-target data. When new photographs are uploaded, the target catalogue needs to be updated. The MVP must implement and test this update process so newly published images become recognisable without requiring a manual developer intervention.

For the first prototype, a single compiled target catalogue containing all registered images is a reasonable starting point. More advanced target partitioning can be introduced if the catalogue grows.

# 12. Initial Technical Limitations to Test

The project must validate the following before commercial launch:

1. Recognition of photographs under different lighting conditions.
2. Recognition of different physical print sizes.
3. Tracking when the phone moves.
4. Video alignment with the photograph's boundaries.
5. Recognition of glossy prints and reflections.
6. Recognition of photographs with low visual detail.
7. Handling of similar-looking or duplicate photographs.
8. Browser camera compatibility across Android devices and browsers.
9. Video loading speed and playback stability.
10. Audio playback permission requirements.

An identical photograph uploaded for two different customers creates a potential ambiguity: visual recognition cannot determine which customer's order is intended if both have the same image. The initial system should detect duplicate targets and flag them for administrator review.

# 13. Non-Functional Requirements

| Requirement | Description |
|---|---|
| Browser access | No app installation |
| Camera | Mobile browser camera access |
| Security | Protected admin login |
| Privacy | Controlled media access |
| Performance | Responsive image recognition |
| Reliability | Graceful handling of tracking loss |
| Compatibility | Test on common Android mobile browsers |
| Scalability | Support multiple registered photographs |
| Media quality | Preserve original video audio |
| Hosting | HTTPS-enabled website |
| Usability | Simple scanning experience |

# 14. Explicitly Out of Scope

The following features are not part of this MVP:

- Customer accounts and OTP login.
- Automated payment integration.
- Razorpay.
- Partner registration.
- Partner commissions.
- Coupon management.
- Partner dashboards.
- Automated customer uploads.
- Automated order management.
- Refund management.
- Android application.
- iOS application.
- AR wedding album packages.
- Customer analytics.
- Marketing automation.

These may be considered after the AR engine is validated.

# 15. MVP Acceptance Criteria

The prototype will be considered successful when:

1. Administrator can securely log in.
2. Administrator can upload a photograph and video.
3. Administrator can publish multiple photo-video pairs.
4. Each photograph receives a unique target ID.
5. The scanner can recognise each registered photograph.
6. Photograph A always retrieves Video A.
7. Photograph B always retrieves Video B.
8. The scanner does not require a QR code to identify the photograph.
9. The QR sticker successfully redirects to the scanner website.
10. The video covers the entire photograph.
11. The video stays aligned as the phone moves.
12. Original video audio can be played.
13. A photograph that is not registered does not trigger an unrelated video.
14. Admin can deactivate an experience.
15. Newly published targets become available to the scanner.

# 16. Definition of Success

The first successful demonstration should look like this:

- Administrator uploads Photograph A and Video A.
- Administrator uploads Photograph B and Video B.
- Both experiences are published.
- Customer opens the scanner website.
- Customer scans Photograph A.
- Video A appears across Photograph A.
- Customer scans Photograph B.
- Video B appears across Photograph B.
- Both videos remain correctly aligned with their respective physical photographs.

If this works reliably using ordinary printed photographs and a mobile browser, the core business concept has been technically demonstrated.

# 17. Development Priority

| Priority | Development task |
|---|---|
| P0 | Prove image recognition with one photograph |
| P0 | Attach and play a video on the recognised image |
| P0 | Achieve full-photo alignment |
| P0 | Maintain tracking while moving the phone |
| P1 | Support multiple image targets |
| P1 | Build admin login |
| P1 | Build photo and video upload |
| P1 | Build target registration and publishing |
| P1 | Connect media mapping to the scanner |
| P2 | Add QR sticker redirection |
| P2 | Improve error handling and browser compatibility |
| P2 | Test with real customers and printed frames |

---

## Final MVP Definition

**AR Photo Frame is a browser-based augmented reality website with a private admin panel. Administrators manually upload and associate multiple photographs with their respective videos. Customers open the website through a QR sticker or direct URL, point their mobile camera at a registered physical photograph, and automatically view its associated video across the full photograph with its original audio. The AR engine must recognise multiple different photographs and maintain accurate visual alignment as the camera moves.**

**The primary goal is to validate the AR experience and test customer demand before investing in payment automation, partner management or a full commercial platform.**