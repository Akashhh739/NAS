# NAS Web Application

A lightweight Network Attached Storage (NAS) web application built with Node.js and Express. It allows you to expose local storage over the internet securely, using `ngrok` for tunneling and `ntfy.sh` for notifications. 

## Features
- **Secure File Storage**: Login/password system for user authentication.
- **Pod Architecture**: Support for isolated storage accounts with different login flows for admins and pods.
- **Ngrok Integration**: Expose your local NAS securely to the internet. The startup script handles downloading and configuring ngrok automatically.
- **Easy Startup**: Includes a `start-nas.bat` script to easily spin up the server and tunnel.

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the root directory (based on `.env.example` if applicable) and add your ngrok auth token:
   ```
   ngrok_api_key="your_ngrok_auth_token_here"
   ntfy_topic="your_ntfy_topic_here"
   ```

## Usage

Simply run the batch script to start the server and the ngrok tunnel:

```bash
start-nas.bat
```

This will:
- Check for and download `ngrok` if it's missing.
- Start the Node.js NAS server running on localhost:3000.
- Start the `ngrok` tunnel and expose the server to the internet.
- Gracefully handle closures and cleanup.

> Note: Make sure to keep your `.env` file safe and **never commit it to version control**.
