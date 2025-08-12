# MeetLite — Browser WebRTC Demo (Chat + Screen Share)

This is a lightweight **static** demo that demonstrates:
- Camera + microphone streaming
- Screen sharing
- DataChannel chat
- Signaling via **BroadcastChannel** for quick same-browser/tab testing
- Manual SDP (copy/paste) option for remote peers (no signaling server)

## How to use (quick)
1. Host these files on any static host (Netlify, GitHub Pages, local file) and open the page in a modern browser.
2. For local testing: open two tabs of the same page in the same browser. Click **Start Camera** on both tabs. Then click **Create Offer** in one tab — the other tab will auto-create an answer (BroadcastChannel is used).
3. For remote testing (different machines/browsers): use the **Local SDP**/ **Remote SDP** boxes — copy the offer text from tab A Local SDP and paste into tab B Remote SDP, then click **Create Answer** on tab B. Copy tab B Local SDP back to tab A Remote SDP and click **Apply Remote SDP**.
4. Click **Share Screen** to share your screen — this replaces the outgoing video track for the peer.
5. Use chat box to send messages via the WebRTC DataChannel.

## Notes & Limitations
- The BroadcastChannel signaling works only for same-origin tabs (same page URL in same browser).
- Manual SDP exchange is tedious for real users; add a simple signaling server (Socket.IO or WebSocket) for real-world use.
- ICE/STUN server used: `stun:stun.l.google.com:19302`. This should work in many NAT situations but a TURN server may be required for restrictive networks (TURN relays media and usually costs money).
- For production, add a proper signaling server, user accounts, room management, and security.

## Deploy
- Drag & drop this folder to Netlify, or push to GitHub and connect to Netlify.
- No build step required — it's plain static HTML/CSS/JS.

## Next steps (I can help)
- Provide a tiny Node.js signaling server (Socket.IO) and show how to deploy it on Railway/Render.
- Add user accounts and room persistence.
- Add TURN server setup recommendations.

