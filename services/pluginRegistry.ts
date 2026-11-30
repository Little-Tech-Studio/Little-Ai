import {
  IntegrationCategory,
  IntegrationPlugin,
  CustomAppConnectorConfig
} from '../types';

export const OFFICIAL_PLUGINS: IntegrationPlugin[] = [
  // ==========================================
  // 1. SOCIAL MEDIA
  // ==========================================
  {
    id: 'instagram',
    name: 'Instagram',
    description: 'Manage Instagram Professional & Creator accounts, fetch media analytics, schedule posts, and read user comments.',
    category: 'social',
    icon: 'fa-instagram',
    brandColor: '#E1306C',
    authType: 'oauth2',
    availableScopes: [
      'instagram_basic',
      'instagram_content_publish',
      'instagram_manage_comments',
      'instagram_manage_insights',
      'pages_show_list'
    ],
    recommendedScopes: ['instagram_basic', 'instagram_content_publish', 'instagram_manage_insights'],
    apiSupportLevel: 'full',
    limitationsNote: 'Official Meta Graph API requires an Instagram Professional (Business or Creator) account connected to a Facebook Page.',
    documentationUrl: 'https://developers.facebook.com/docs/instagram-api',
    authUrl: 'https://www.facebook.com/v19.0/dialog/oauth',
    requiredCredentials: [
      {
        key: 'access_token',
        label: 'Instagram / Meta Graph User Access Token',
        type: 'password',
        placeholder: 'EAABw...',
        hint: 'Generate via Meta for Developers App Dashboard or OAuth popup'
      },
      {
        key: 'instagram_account_id',
        label: 'Instagram Business Account ID (Optional)',
        type: 'text',
        placeholder: '178414...',
        hint: 'Auto-detected from /me/accounts if left blank'
      }
    ],
    actions: [
      {
        id: 'get_profile',
        name: 'Get Account Profile',
        description: 'Fetch username, bio, follower count, and media metrics'
      },
      {
        id: 'list_recent_media',
        name: 'List Recent Posts',
        description: 'Retrieve latest photos, carousels, reels, likes, and comment counts'
      },
      {
        id: 'publish_photo',
        name: 'Publish Image Post',
        description: 'Publish an image with caption to your Instagram feed',
        dangerous: true,
        parameters: [
          { name: 'image_url', label: 'Public Image URL', type: 'string', required: true, description: 'HTTPS URL of the image to post' },
          { name: 'caption', label: 'Post Caption', type: 'text', required: true, description: 'Text caption including hashtags' }
        ]
      }
    ]
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    description: 'Connect TikTok for Developers account to query creator statistics, video metrics, and video publish webhooks.',
    category: 'social',
    icon: 'fa-tiktok',
    brandColor: '#000000',
    authType: 'oauth2',
    availableScopes: ['user.info.basic', 'video.list', 'video.upload'],
    recommendedScopes: ['user.info.basic', 'video.list'],
    apiSupportLevel: 'limited',
    limitationsNote: 'TikTok Content Posting API requires approved Commercial Content partner status and TikTok Developer review.',
    documentationUrl: 'https://developers.tiktok.com/doc/overview',
    requiredCredentials: [
      {
        key: 'client_key',
        label: 'TikTok Client Key',
        type: 'text',
        placeholder: 'awxxxxxxxxxx',
        hint: 'From TikTok Developer Console'
      },
      {
        key: 'access_token',
        label: 'TikTok Access Token',
        type: 'password',
        placeholder: 'act.xxxxxxxxxx'
      }
    ],
    actions: [
      {
        id: 'get_creator_info',
        name: 'Get Creator Metrics',
        description: 'Retrieve profile details and follower engagement statistics'
      },
      {
        id: 'list_videos',
        name: 'List Creator Videos',
        description: 'Retrieve views, likes, shares, and comments on published videos'
      }
    ]
  },
  {
    id: 'facebook',
    name: 'Facebook Pages',
    description: 'Connect Facebook Pages to publish status updates, view page performance insights, and read visitor comments.',
    category: 'social',
    icon: 'fa-facebook',
    brandColor: '#1877F2',
    authType: 'oauth2',
    availableScopes: ['pages_manage_posts', 'pages_read_engagement', 'pages_show_list'],
    recommendedScopes: ['pages_manage_posts', 'pages_read_engagement'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.facebook.com/docs/pages-api',
    requiredCredentials: [
      {
        key: 'page_access_token',
        label: 'Page Access Token',
        type: 'password',
        placeholder: 'EAAG...',
        hint: 'Long-lived Facebook Page Access Token'
      },
      {
        key: 'page_id',
        label: 'Facebook Page ID',
        type: 'text',
        placeholder: '100092837492...',
        hint: 'Your Facebook Page numeric ID'
      }
    ],
    actions: [
      {
        id: 'get_page_insights',
        name: 'Get Page Reach & Insights',
        description: 'Fetch post impressions, engagement rate, and page fans'
      },
      {
        id: 'publish_feed_post',
        name: 'Publish Page Post',
        description: 'Publish a status update or link to your Facebook Page',
        dangerous: true,
        parameters: [
          { name: 'message', label: 'Post Message', type: 'text', required: true, description: 'Post content' }
        ]
      }
    ]
  },
  {
    id: 'x_twitter',
    name: 'X (Twitter)',
    description: 'Post tweets, search hashtags, inspect mentions, and monitor X account metrics using the official X API v2.',
    category: 'social',
    icon: 'fa-x-twitter',
    brandColor: '#1DA1F2',
    authType: 'token',
    availableScopes: ['tweet.read', 'tweet.write', 'users.read'],
    recommendedScopes: ['tweet.read', 'tweet.write', 'users.read'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developer.x.com/en/docs/x-api',
    requiredCredentials: [
      {
        key: 'bearer_token',
        label: 'X API Bearer Token',
        type: 'password',
        placeholder: 'AAAA...',
        hint: 'From X Developer Portal Project & App Keys'
      },
      {
        key: 'api_key',
        label: 'API Key (Consumer Key)',
        type: 'text',
        placeholder: 'vx...',
        hint: 'Required for write actions (posting tweets)'
      },
      {
        key: 'api_secret',
        label: 'API Key Secret',
        type: 'password',
        placeholder: 'hY...'
      },
      {
        key: 'access_token',
        label: 'Access Token',
        type: 'text',
        placeholder: '1234...'
      },
      {
        key: 'access_secret',
        label: 'Access Token Secret',
        type: 'password',
        placeholder: 'v9...'
      }
    ],
    actions: [
      {
        id: 'get_me',
        name: 'Get User Profile',
        description: 'Verify authenticated account and view follower stats'
      },
      {
        id: 'post_tweet',
        name: 'Post Tweet',
        description: 'Publish a new tweet/post on X',
        dangerous: true,
        parameters: [
          { name: 'text', label: 'Tweet Content', type: 'text', required: true, description: 'Max 280 characters' }
        ]
      },
      {
        id: 'search_recent_tweets',
        name: 'Search Recent Tweets',
        description: 'Search X for tweets matching a keyword or hashtag',
        parameters: [
          { name: 'query', label: 'Search Query', type: 'string', required: true, description: 'Search term or #hashtag' }
        ]
      }
    ]
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    description: 'Share professional updates, articles, and monitor engagement on LinkedIn personal profile and company pages.',
    category: 'social',
    icon: 'fa-linkedin',
    brandColor: '#0A66C2',
    authType: 'oauth2',
    availableScopes: ['openid', 'profile', 'w_member_social', 'r_organization_social'],
    recommendedScopes: ['openid', 'profile', 'w_member_social'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://learn.microsoft.com/en-us/linkedin/',
    requiredCredentials: [
      {
        key: 'access_token',
        label: 'LinkedIn OAuth Access Token',
        type: 'password',
        placeholder: 'AQV...',
        hint: 'Generated via LinkedIn Developer Portal'
      }
    ],
    actions: [
      {
        id: 'get_profile',
        name: 'Get LinkedIn Profile',
        description: 'Fetch authenticated user name, headline, and vanity URL'
      },
      {
        id: 'share_post',
        name: 'Share Update',
        description: 'Post text or an article link to your LinkedIn feed',
        dangerous: true,
        parameters: [
          { name: 'commentary', label: 'Post Text', type: 'text', required: true, description: 'Your message' }
        ]
      }
    ]
  },
  {
    id: 'youtube',
    name: 'YouTube',
    description: 'Search video library, query channel metrics, inspect video comments, and manage playlists via YouTube Data API v3.',
    category: 'social',
    icon: 'fa-youtube',
    brandColor: '#FF0000',
    authType: 'api_key',
    availableScopes: ['https://www.googleapis.com/auth/youtube.readonly'],
    recommendedScopes: ['https://www.googleapis.com/auth/youtube.readonly'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.google.com/youtube/v3',
    requiredCredentials: [
      {
        key: 'api_key',
        label: 'Google Cloud API Key (with YouTube Data API enabled)',
        type: 'password',
        placeholder: 'AIzaSy...',
        hint: 'From Google Cloud Console Credentials'
      }
    ],
    actions: [
      {
        id: 'search_videos',
        name: 'Search Videos',
        description: 'Search YouTube for videos with view counts and channel info',
        parameters: [
          { name: 'query', label: 'Search Query', type: 'string', required: true, description: 'Keyword to search' }
        ]
      },
      {
        id: 'get_channel_stats',
        name: 'Get Channel Statistics',
        description: 'Inspect channel subscriber count, video count, and total views',
        parameters: [
          { name: 'channel_id', label: 'Channel ID (or Username)', type: 'string', required: true, description: 'YouTube channel ID' }
        ]
      }
    ]
  },

  // ==========================================
  // 2. MESSAGING
  // ==========================================
  {
    id: 'whatsapp',
    name: 'WhatsApp Business',
    description: 'Official WhatsApp Business Cloud API. Send automated template notifications, interactive replies, and monitor incoming chats.',
    category: 'messaging',
    icon: 'fa-whatsapp',
    brandColor: '#25D366',
    authType: 'token',
    availableScopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
    recommendedScopes: ['whatsapp_business_messaging'],
    apiSupportLevel: 'full',
    limitationsNote: 'Requires a Meta Developer App with WhatsApp Cloud API enabled and a verified Phone Number ID. Free 1,000 monthly conversations included by Meta.',
    documentationUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
    requiredCredentials: [
      {
        key: 'phone_number_id',
        label: 'WhatsApp Phone Number ID',
        type: 'text',
        placeholder: '1092837465...',
        hint: 'From Meta Developer Portal WhatsApp > API Setup'
      },
      {
        key: 'access_token',
        label: 'Permanent System User Access Token',
        type: 'password',
        placeholder: 'EAABw...',
        hint: 'Generate under Business Settings > System Users'
      }
    ],
    actions: [
      {
        id: 'send_text_message',
        name: 'Send Direct Message',
        description: 'Send a direct WhatsApp message to a phone number (e.g. customer notification)',
        dangerous: true,
        parameters: [
          { name: 'recipient_phone', label: 'Recipient Phone (+E.164)', type: 'string', required: true, description: 'Format: +1234567890' },
          { name: 'message', label: 'Message Body', type: 'text', required: true, description: 'Text message content' }
        ]
      },
      {
        id: 'verify_phone_status',
        name: 'Verify Phone & Health',
        description: 'Verify WhatsApp Business phone number status, display name, and quality rating'
      }
    ]
  },
  {
    id: 'telegram',
    name: 'Telegram Bot',
    description: 'Connect Telegram via official Bot API. Broadcast announcements, send notifications to channels/groups, and chat with users.',
    category: 'messaging',
    icon: 'fa-telegram',
    brandColor: '#229ED9',
    authType: 'token',
    availableScopes: ['bot_messaging', 'channel_admin'],
    recommendedScopes: ['bot_messaging'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://core.telegram.org/bots/api',
    requiredCredentials: [
      {
        key: 'bot_token',
        label: 'Telegram Bot Token',
        type: 'password',
        placeholder: '123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ',
        hint: 'Create a bot using @BotFather on Telegram to get your token'
      },
      {
        key: 'default_chat_id',
        label: 'Default Chat ID / Channel Username (Optional)',
        type: 'text',
        placeholder: '-1001234567890 or @mychannel',
        hint: 'Channel or personal chat ID to send notifications to'
      }
    ],
    actions: [
      {
        id: 'get_me',
        name: 'Verify Bot Identity',
        description: 'Check bot username, name, and connection status'
      },
      {
        id: 'send_message',
        name: 'Send Telegram Message',
        description: 'Send a notification or message to a chat or channel',
        dangerous: true,
        parameters: [
          { name: 'chat_id', label: 'Chat ID / Channel', type: 'string', required: true, description: 'Recipient chat ID or @channel' },
          { name: 'text', label: 'Message Text', type: 'text', required: true, description: 'Markdown supported' }
        ]
      },
      {
        id: 'get_updates',
        name: 'Get Recent Messages',
        description: 'Fetch recent incoming messages received by the bot'
      }
    ]
  },
  {
    id: 'discord',
    name: 'Discord',
    description: 'Send alerts, messages, and rich embeds to Discord channels via Webhooks or Bot Token.',
    category: 'messaging',
    icon: 'fa-discord',
    brandColor: '#5865F2',
    authType: 'webhook',
    availableScopes: ['webhook.incoming', 'bot'],
    recommendedScopes: ['webhook.incoming'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://discord.com/developers/docs/resources/webhook',
    requiredCredentials: [
      {
        key: 'webhook_url',
        label: 'Discord Channel Webhook URL',
        type: 'password',
        placeholder: 'https://discord.com/api/webhooks/...',
        hint: 'In Discord: Channel Settings > Integrations > Webhooks > Copy Webhook URL'
      }
    ],
    actions: [
      {
        id: 'send_webhook_message',
        name: 'Send Channel Alert',
        description: 'Post a formatted announcement or alert to your Discord channel',
        dangerous: true,
        parameters: [
          { name: 'content', label: 'Message Content', type: 'text', required: true, description: 'Text message to post' },
          { name: 'username', label: 'Custom Bot Name', type: 'string', required: false, description: 'Override default bot username' }
        ]
      }
    ]
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Post messages, summarize channel discussions, and trigger alerts in Slack workspaces via Slack Web API.',
    category: 'messaging',
    icon: 'fa-slack',
    brandColor: '#4A154B',
    authType: 'token',
    availableScopes: ['chat:write', 'channels:read', 'users:read'],
    recommendedScopes: ['chat:write', 'channels:read'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://api.slack.com/web',
    requiredCredentials: [
      {
        key: 'bot_token',
        label: 'Slack Bot User OAuth Token',
        type: 'password',
        placeholder: 'xoxb-...',
        hint: 'From api.slack.com/apps > OAuth & Permissions'
      }
    ],
    actions: [
      {
        id: 'test_auth',
        name: 'Verify Slack Connection',
        description: 'Check team name, bot user ID, and URL'
      },
      {
        id: 'list_channels',
        name: 'List Public Channels',
        description: 'Fetch channels available in the Slack workspace'
      },
      {
        id: 'post_message',
        name: 'Post Channel Message',
        description: 'Send a message to a Slack channel',
        dangerous: true,
        parameters: [
          { name: 'channel', label: 'Channel Name or ID', type: 'string', required: true, description: '#general or C12345' },
          { name: 'text', label: 'Message', type: 'text', required: true, description: 'Message body' }
        ]
      }
    ]
  },

  // ==========================================
  // 3. MUSIC & ENTERTAINMENT
  // ==========================================
  {
    id: 'spotify',
    name: 'Spotify',
    description: 'Control music playback, search songs & artists, query playlists, and view currently playing audio via Spotify Web API.',
    category: 'music',
    icon: 'fa-spotify',
    brandColor: '#1DB954',
    authType: 'oauth2',
    availableScopes: [
      'user-read-playback-state',
      'user-modify-playback-state',
      'user-read-currently-playing',
      'playlist-read-private',
      'user-library-read'
    ],
    recommendedScopes: ['user-read-playback-state', 'user-modify-playback-state', 'user-read-currently-playing'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developer.spotify.com/documentation/web-api',
    requiredCredentials: [
      {
        key: 'client_id',
        label: 'Spotify Client ID',
        type: 'text',
        placeholder: 'c1a2b3...',
        hint: 'From developer.spotify.com/dashboard'
      },
      {
        key: 'access_token',
        label: 'User Access Token (or Bearer Token)',
        type: 'password',
        placeholder: 'BQC...',
        hint: 'Connect via OAuth or paste developer access token'
      }
    ],
    actions: [
      {
        id: 'search_tracks',
        name: 'Search Tracks & Artists',
        description: 'Search Spotify catalog for music with preview URLs and album covers',
        parameters: [
          { name: 'query', label: 'Track / Artist / Album', type: 'string', required: true, description: 'Song name or artist' }
        ]
      },
      {
        id: 'get_current_playback',
        name: 'Get Currently Playing',
        description: 'Inspect currently playing song, artist, and progress'
      },
      {
        id: 'play_track',
        name: 'Play Track / Music',
        description: 'Trigger Spotify playback for a song',
        parameters: [
          { name: 'track_uri', label: 'Spotify Track URI or Song Name', type: 'string', required: true, description: 'spotify:track:... or title' }
        ]
      }
    ]
  },

  // ==========================================
  // 4. PRODUCTIVITY & GOOGLE WORKSPACE
  // ==========================================
  {
    id: 'google_calendar',
    name: 'Google Calendar',
    description: 'Official Google Calendar integration via Google Workspace. Fetch upcoming meetings, create calendar events with Google Meet links, and reschedule schedules.',
    category: 'productivity',
    icon: 'fa-calendar-days',
    brandColor: '#4285F4',
    authType: 'firebase_workspace',
    availableScopes: ['https://www.googleapis.com/auth/calendar'],
    recommendedScopes: ['https://www.googleapis.com/auth/calendar'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.google.com/calendar/api',
    actions: [
      {
        id: 'list_events',
        name: 'List Upcoming Events',
        description: 'Fetch next 20 scheduled calendar events with times and meeting links'
      },
      {
        id: 'create_event',
        name: 'Add Calendar Event',
        description: 'Schedule a new calendar appointment with optional Google Meet link',
        dangerous: true,
        parameters: [
          { name: 'summary', label: 'Meeting Title', type: 'string', required: true, description: 'Title of event' },
          { name: 'start_time', label: 'Start Time (ISO)', type: 'string', required: true, description: 'YYYY-MM-DDTHH:mm:00' },
          { name: 'end_time', label: 'End Time (ISO)', type: 'string', required: true, description: 'YYYY-MM-DDTHH:mm:00' },
          { name: 'location', label: 'Location (Optional)', type: 'string', required: false, description: 'Physical or virtual location' }
        ]
      }
    ]
  },
  {
    id: 'google_drive',
    name: 'Google Drive',
    description: 'Search documents, files, folders, and read metadata across your Google Drive cloud storage.',
    category: 'storage',
    icon: 'fa-google-drive',
    brandColor: '#0F9D58',
    authType: 'firebase_workspace',
    availableScopes: ['https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/drive'],
    recommendedScopes: ['https://www.googleapis.com/auth/drive.readonly'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.google.com/drive/api',
    actions: [
      {
        id: 'list_files',
        name: 'List Recent Files',
        description: 'List recent files, spreadsheets, slides, and docs with web links'
      },
      {
        id: 'search_drive',
        name: 'Search Files in Drive',
        description: 'Search files by keyword, mimeType, or author',
        parameters: [
          { name: 'query', label: 'Search Query', type: 'string', required: true, description: 'Filename or search phrase' }
        ]
      }
    ]
  },
  {
    id: 'google_docs',
    name: 'Google Docs',
    description: 'Read document content, append text, and create new Google Docs documents via Google Workspace API.',
    category: 'productivity',
    icon: 'fa-file-lines',
    brandColor: '#4285F4',
    authType: 'firebase_workspace',
    availableScopes: ['https://www.googleapis.com/auth/docs'],
    recommendedScopes: ['https://www.googleapis.com/auth/docs'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.google.com/docs/api',
    actions: [
      {
        id: 'create_doc',
        name: 'Create New Document',
        description: 'Create a new Google Document with initial text content',
        dangerous: true,
        parameters: [
          { name: 'title', label: 'Document Title', type: 'string', required: true, description: 'Name of document' },
          { name: 'content', label: 'Body Text', type: 'text', required: false, description: 'Initial text content' }
        ]
      }
    ]
  },
  {
    id: 'google_sheets',
    name: 'Google Sheets',
    description: 'Read spreadsheets, append rows, and update spreadsheet data via Google Sheets v4 API.',
    category: 'productivity',
    icon: 'fa-table',
    brandColor: '#0F9D58',
    authType: 'firebase_workspace',
    availableScopes: ['https://www.googleapis.com/auth/sheets'],
    recommendedScopes: ['https://www.googleapis.com/auth/sheets'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.google.com/sheets/api',
    actions: [
      {
        id: 'read_sheet_values',
        name: 'Read Spreadsheet Rows',
        description: 'Fetch row and column values from a Google Sheet range',
        parameters: [
          { name: 'spreadsheet_id', label: 'Spreadsheet ID', type: 'string', required: true, description: 'ID from Google Sheets URL' },
          { name: 'range', label: 'Sheet Range (e.g. Sheet1!A1:E20)', type: 'string', required: true, description: 'Range to query' }
        ]
      },
      {
        id: 'append_row',
        name: 'Append Data Row',
        description: 'Append a new row of values to a Google Sheet',
        dangerous: true,
        parameters: [
          { name: 'spreadsheet_id', label: 'Spreadsheet ID', type: 'string', required: true, description: 'Spreadsheet ID' },
          { name: 'row_values', label: 'Comma-separated values', type: 'text', required: true, description: 'Val1, Val2, Val3...' }
        ]
      }
    ]
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Connect Notion workspaces to query databases, search notes, and create pages with markdown formatting.',
    category: 'productivity',
    icon: 'fa-book-bookmark',
    brandColor: '#000000',
    authType: 'token',
    availableScopes: ['read_content', 'update_content', 'insert_content'],
    recommendedScopes: ['read_content', 'insert_content'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.notion.com',
    requiredCredentials: [
      {
        key: 'internal_token',
        label: 'Notion Internal Integration Secret',
        type: 'password',
        placeholder: 'secret_xxxxxxxxxxxxxxxxxxxxxxxx',
        hint: 'From notion.so/my-integrations > New Integration'
      }
    ],
    actions: [
      {
        id: 'search_notion',
        name: 'Search Workspace & Notes',
        description: 'Search pages and databases in your Notion workspace',
        parameters: [
          { name: 'query', label: 'Search Query', type: 'string', required: true, description: 'Keyword to search' }
        ]
      },
      {
        id: 'create_page',
        name: 'Create Notion Page',
        description: 'Create a new page in a database or parent page',
        dangerous: true,
        parameters: [
          { name: 'parent_id', label: 'Parent Page or Database ID', type: 'string', required: true, description: '32-character Notion UUID' },
          { name: 'title', label: 'Page Title', type: 'string', required: true, description: 'Title of the page' },
          { name: 'content', label: 'Page Body (Markdown)', type: 'text', required: false, description: 'Content paragraphs' }
        ]
      }
    ]
  },
  {
    id: 'trello',
    name: 'Trello',
    description: 'Manage boards, lists, and create or move task cards using the official Trello REST API.',
    category: 'productivity',
    icon: 'fa-trello',
    brandColor: '#0052CC',
    authType: 'token',
    availableScopes: ['read', 'write'],
    recommendedScopes: ['read', 'write'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developer.atlassian.com/cloud/trello/rest',
    requiredCredentials: [
      {
        key: 'api_key',
        label: 'Trello API Key',
        type: 'text',
        placeholder: '9d8f7e...',
        hint: 'From trello.com/power-ups/admin'
      },
      {
        key: 'api_token',
        label: 'Trello API Token',
        type: 'password',
        placeholder: 'ATTA...'
      }
    ],
    actions: [
      {
        id: 'list_boards',
        name: 'List Boards',
        description: 'Fetch your active Trello boards and project lists'
      },
      {
        id: 'create_card',
        name: 'Create Task Card',
        description: 'Add a new card to a Trello list',
        dangerous: true,
        parameters: [
          { name: 'list_id', label: 'List ID', type: 'string', required: true, description: 'Target Trello list ID' },
          { name: 'name', label: 'Card Title', type: 'string', required: true, description: 'Task name' },
          { name: 'desc', label: 'Description', type: 'text', required: false, description: 'Task details' }
        ]
      }
    ]
  },

  // ==========================================
  // 5. EMAIL
  // ==========================================
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Official Gmail integration via Google Workspace. Read emails, summarize inbox threads, and send replies.',
    category: 'email',
    icon: 'fa-envelope',
    brandColor: '#EA4335',
    authType: 'firebase_workspace',
    availableScopes: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/gmail.modify'
    ],
    recommendedScopes: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://developers.google.com/gmail/api',
    actions: [
      {
        id: 'list_threads',
        name: 'List Recent Inbox Emails',
        description: 'Fetch recent email messages, subjects, senders, and snippets'
      },
      {
        id: 'send_email',
        name: 'Send Email',
        description: 'Send an email to a recipient',
        dangerous: true,
        parameters: [
          { name: 'to', label: 'Recipient Email', type: 'string', required: true, description: 'user@example.com' },
          { name: 'subject', label: 'Subject', type: 'string', required: true, description: 'Email subject' },
          { name: 'body', label: 'Message Body', type: 'text', required: true, description: 'Email content' }
        ]
      }
    ]
  },
  {
    id: 'outlook',
    name: 'Microsoft Outlook',
    description: 'Connect Microsoft 365 Outlook to inspect email folders, query messages, and send emails via Microsoft Graph API.',
    category: 'email',
    icon: 'fa-microsoft',
    brandColor: '#0078D4',
    authType: 'oauth2',
    availableScopes: ['Mail.Read', 'Mail.Send', 'User.Read'],
    recommendedScopes: ['Mail.Read', 'Mail.Send'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://learn.microsoft.com/en-us/graph/api/resources/mail-api-overview',
    requiredCredentials: [
      {
        key: 'access_token',
        label: 'Microsoft Graph Access Token',
        type: 'password',
        placeholder: 'EwB...',
        hint: 'Generate via Microsoft Entra ID App Registration or OAuth popup'
      }
    ],
    actions: [
      {
        id: 'list_messages',
        name: 'List Recent Emails',
        description: 'Fetch latest inbox emails from Microsoft 365'
      },
      {
        id: 'send_mail',
        name: 'Send Outlook Email',
        description: 'Send an email through Outlook mail server',
        dangerous: true,
        parameters: [
          { name: 'to_email', label: 'Recipient Email', type: 'string', required: true, description: 'recipient@domain.com' },
          { name: 'subject', label: 'Subject', type: 'string', required: true, description: 'Subject line' },
          { name: 'content', label: 'Body Text', type: 'text', required: true, description: 'Message body' }
        ]
      }
    ]
  },

  // ==========================================
  // 6. DEVELOPER TOOLS
  // ==========================================
  {
    id: 'github',
    name: 'GitHub',
    description: 'Inspect repositories, create issues, review pull requests, check workflow runs, and monitor commits using the official GitHub REST API.',
    category: 'developer',
    icon: 'fa-github',
    brandColor: '#24292E',
    authType: 'token',
    availableScopes: ['repo', 'read:user', 'workflow'],
    recommendedScopes: ['repo', 'read:user'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://docs.github.com/en/rest',
    requiredCredentials: [
      {
        key: 'personal_access_token',
        label: 'GitHub Personal Access Token (classic or fine-grained)',
        type: 'password',
        placeholder: 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        hint: 'From github.com/settings/tokens with repo and read:user scopes'
      }
    ],
    actions: [
      {
        id: 'get_user_repos',
        name: 'List Repositories',
        description: 'Fetch your repositories with stars, forks, visibility, and language stats'
      },
      {
        id: 'list_issues',
        name: 'List Repository Issues',
        description: 'List open issues on a repository',
        parameters: [
          { name: 'owner', label: 'Repository Owner / Org', type: 'string', required: true, description: 'GitHub username or organization' },
          { name: 'repo', label: 'Repository Name', type: 'string', required: true, description: 'Name of the repository' }
        ]
      },
      {
        id: 'create_issue',
        name: 'Create Issue',
        description: 'File a new bug report or issue on a GitHub repository',
        dangerous: true,
        parameters: [
          { name: 'owner', label: 'Repo Owner', type: 'string', required: true, description: 'GitHub username or org' },
          { name: 'repo', label: 'Repo Name', type: 'string', required: true, description: 'Repository name' },
          { name: 'title', label: 'Issue Title', type: 'string', required: true, description: 'Short summary' },
          { name: 'body', label: 'Issue Description', type: 'text', required: false, description: 'Detailed problem description' }
        ]
      }
    ]
  },
  {
    id: 'gitlab',
    name: 'GitLab',
    description: 'Query projects, monitor CI/CD pipelines, and manage merge requests via official GitLab REST API.',
    category: 'developer',
    icon: 'fa-gitlab',
    brandColor: '#FC6D26',
    authType: 'token',
    availableScopes: ['read_api', 'read_repository', 'write_repository'],
    recommendedScopes: ['read_api'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://docs.gitlab.com/ee/api/rest',
    requiredCredentials: [
      {
        key: 'personal_access_token',
        label: 'GitLab Personal Access Token',
        type: 'password',
        placeholder: 'glpat-xxxxxxxxxxxxxxxxxxxx',
        hint: 'From gitlab.com/-/user_settings/personal_access_tokens'
      },
      {
        key: 'gitlab_host',
        label: 'GitLab Host (Optional for Self-hosted)',
        type: 'text',
        placeholder: 'https://gitlab.com',
        hint: 'Defaults to https://gitlab.com'
      }
    ],
    actions: [
      {
        id: 'list_projects',
        name: 'List Projects',
        description: 'Query your GitLab projects with star count and last activity'
      },
      {
        id: 'get_pipeline_status',
        name: 'Get CI/CD Pipeline Status',
        description: 'Check latest build status for a GitLab project',
        parameters: [
          { name: 'project_id', label: 'Project ID or Path', type: 'string', required: true, description: 'Numeric project ID or owner/project' }
        ]
      }
    ]
  },

  // ==========================================
  // 7. BUSINESS & BILLING
  // ==========================================
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Inspect account balances, list recent customer payments, and query invoice data via Stripe official REST API.',
    category: 'business',
    icon: 'fa-stripe',
    brandColor: '#635BFF',
    authType: 'token',
    availableScopes: ['read_only'],
    recommendedScopes: ['read_only'],
    apiSupportLevel: 'full',
    documentationUrl: 'https://stripe.com/docs/api',
    requiredCredentials: [
      {
        key: 'restricted_key',
        label: 'Stripe Restricted / Secret API Key',
        type: 'password',
        placeholder: 'rk_live_... or rk_test_...',
        hint: 'From dashboard.stripe.com/apikeys (recommend read-only restricted key)'
      }
    ],
    actions: [
      {
        id: 'get_balance',
        name: 'Get Stripe Balance',
        description: 'Check available and pending balances across currencies'
      },
      {
        id: 'list_recent_charges',
        name: 'List Recent Transactions',
        description: 'List recent customer payments with status and amount'
      }
    ]
  }
];

const CUSTOM_PLUGINS_KEY = 'little_ai_custom_plugins_v3_2';

export function getCustomPlugins(): IntegrationPlugin[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_PLUGINS_KEY);
    if (!raw) return [];
    const configs: CustomAppConnectorConfig[] = JSON.parse(raw);
    return configs.map(configToPlugin);
  } catch (err) {
    console.error('Failed to load custom plugins:', err);
    return [];
  }
}

export function saveCustomPlugin(config: CustomAppConnectorConfig): IntegrationPlugin {
  if (typeof window === 'undefined') return configToPlugin(config);
  try {
    const raw = localStorage.getItem(CUSTOM_PLUGINS_KEY);
    const existing: CustomAppConnectorConfig[] = raw ? JSON.parse(raw) : [];
    const updated = [config, ...existing.filter(c => c.id !== config.id)];
    localStorage.setItem(CUSTOM_PLUGINS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save custom plugin:', err);
  }
  return configToPlugin(config);
}

export function deleteCustomPlugin(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(CUSTOM_PLUGINS_KEY);
    if (!raw) return;
    const existing: CustomAppConnectorConfig[] = JSON.parse(raw);
    const filtered = existing.filter(c => c.id !== id);
    localStorage.setItem(CUSTOM_PLUGINS_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.error('Failed to delete custom plugin:', err);
  }
}

function configToPlugin(config: CustomAppConnectorConfig): IntegrationPlugin {
  return {
    id: config.id,
    name: config.name,
    description: `Custom connector to ${config.baseUrl}. User-defined microservice and API integration.`,
    category: config.category || 'other',
    icon: 'fa-puzzle-piece',
    brandColor: '#A855F7',
    authType: config.authType,
    availableScopes: config.scopes || [],
    recommendedScopes: config.scopes || [],
    apiSupportLevel: 'full',
    documentationUrl: config.docsUrl,
    authUrl: config.authUrl,
    tokenUrl: config.tokenUrl,
    isCustom: true,
    requiredCredentials: [
      {
        key: 'api_token',
        label: 'API Token / Secret Key',
        type: 'password',
        placeholder: 'Secret key or access token',
        hint: `Injected into header: ${config.apiKeyHeaderName || 'Authorization: Bearer <token>'}`
      }
    ],
    actions: [
      {
        id: 'custom_ping',
        name: 'Health Check (GET /)',
        description: 'Send test ping request to base API endpoint'
      },
      {
        id: 'custom_request',
        name: 'Execute Custom Request',
        description: 'Invoke an endpoint on this custom application',
        dangerous: false,
        parameters: [
          { name: 'endpoint', label: 'Sub-path', type: 'string', required: true, description: 'e.g. /users or /v1/data' },
          { name: 'method', label: 'HTTP Method', type: 'select', required: true, description: 'GET, POST, PUT, DELETE', options: ['GET', 'POST', 'PUT', 'DELETE'], defaultValue: 'GET' },
          { name: 'payload', label: 'JSON Payload', type: 'text', required: false, description: 'Optional JSON payload for POST/PUT' }
        ]
      }
    ]
  };
}

export function getAllPlugins(): IntegrationPlugin[] {
  const custom = getCustomPlugins();
  return [...OFFICIAL_PLUGINS, ...custom];
}

export function getPluginById(id: string): IntegrationPlugin | undefined {
  return getAllPlugins().find(p => p.id === id);
}

export function getPluginsByCategory(category: IntegrationCategory | 'all'): IntegrationPlugin[] {
  const all = getAllPlugins();
  if (category === 'all') return all;
  return all.filter(p => p.category === category);
}

export function searchPlugins(query: string, category: IntegrationCategory | 'all' = 'all'): IntegrationPlugin[] {
  let list = getPluginsByCategory(category);
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q) ||
    p.category.toLowerCase().includes(q) ||
    p.availableScopes.some(s => s.toLowerCase().includes(q))
  );
}

// ============================================================
// MODULAR PLUGIN REGISTRY PATTERN & DYNAMIC INTENT DISPATCHER
// ============================================================

export interface AICapabilityIntentMatch {
  matched: boolean;
  confidence: number;
  extractedParams?: Record<string, any>;
}

export interface CapabilityExecutionContext {
  userId?: string;
  userConfirmed?: boolean;
}

export interface AICapabilityExecutionResult {
  success: boolean;
  markdown: string;
  data?: any;
  error?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
}

export interface AICapabilityPlugin {
  id: string; // e.g. 'instagram_poster', 'calendar_sync'
  name: string; // Human readable name
  pluginId: string; // Reference to integration app: 'instagram', 'google_calendar', etc.
  description: string;
  category: IntegrationCategory;
  isDangerous?: boolean;
  matchIntent: (prompt: string) => AICapabilityIntentMatch;
  execute: (params: Record<string, any>, context: CapabilityExecutionContext) => Promise<AICapabilityExecutionResult>;
}

export class PluginRegistry {
  private static instance: PluginRegistry | null = null;
  private capabilities: Map<string, AICapabilityPlugin> = new Map();

  private constructor() {
    this.registerDefaultCapabilities();
  }

  public static getInstance(): PluginRegistry {
    if (!PluginRegistry.instance) {
      PluginRegistry.instance = new PluginRegistry();
    }
    return PluginRegistry.instance;
  }

  /**
   * Register a new AI Capability Plugin dynamically without modifying main chat code
   */
  public registerCapability(capability: AICapabilityPlugin): void {
    this.capabilities.set(capability.id, capability);
    console.log(`[PluginRegistry] Registered capability: ${capability.id} (${capability.name})`);
  }

  /**
   * Unregister an AI Capability Plugin
   */
  public unregisterCapability(id: string): boolean {
    return this.capabilities.delete(id);
  }

  /**
   * Retrieve a capability by ID
   */
  public getCapability(id: string): AICapabilityPlugin | undefined {
    return this.capabilities.get(id);
  }

  /**
   * List all registered capabilities
   */
  public getAllCapabilities(): AICapabilityPlugin[] {
    return Array.from(this.capabilities.values());
  }

  /**
   * Dynamic intent matching: identifies the best matching capability for a natural language prompt
   */
  public findMatchingCapability(prompt: string): { capability: AICapabilityPlugin; params: Record<string, any>; confidence: number } | null {
    let bestMatch: { capability: AICapabilityPlugin; params: Record<string, any>; confidence: number } | null = null;

    for (const capability of this.capabilities.values()) {
      const match = capability.matchIntent(prompt);
      if (match.matched && match.confidence > (bestMatch ? bestMatch.confidence : 0.45)) {
        bestMatch = {
          capability,
          params: match.extractedParams || {},
          confidence: match.confidence
        };
      }
    }

    return bestMatch;
  }

  /**
   * Dispatch prompt dynamically to the registered capability
   */
  public async dispatchIntent(
    prompt: string,
    context: CapabilityExecutionContext = {}
  ): Promise<{
    handled: boolean;
    capabilityId?: string;
    pluginId?: string;
    appName?: string;
    responseMarkdown?: string;
    isSensitive?: boolean;
    pendingExecution?: () => Promise<any>;
  }> {
    const match = this.findMatchingCapability(prompt);
    if (!match) {
      return { handled: false };
    }

    const { capability, params } = match;
    const plugin = getPluginById(capability.pluginId);
    const appName = plugin?.name || capability.name;

    // Check connection status dynamically
    const { getStoredConnectedApps } = await import('./integrationService');
    const connectedList = getStoredConnectedApps();
    const isConnected = connectedList.some(a => a.pluginId === capability.pluginId && a.status === 'connected');

    if (!isConnected && !['google_calendar', 'gmail', 'google_drive'].includes(capability.pluginId)) {
      return {
        handled: true,
        capabilityId: capability.id,
        pluginId: capability.pluginId,
        appName,
        responseMarkdown: `### 🔌 ${appName} Not Connected\n\nI recognized your intent for **${capability.name}**, but your **${appName}** account is not currently connected.\n\nTo link your account:\n1. Open the **Apps & Integrations** hub.\n2. Locate **${appName}** and complete the OAuth 2.0 handshake.\n3. Once verified, Little AI will execute this command immediately.`
      };
    }

    try {
      const result = await capability.execute(params, context);
      return {
        handled: true,
        capabilityId: capability.id,
        pluginId: capability.pluginId,
        appName,
        responseMarkdown: result.markdown,
        isSensitive: capability.isDangerous
      };
    } catch (err: any) {
      return {
        handled: true,
        capabilityId: capability.id,
        pluginId: capability.pluginId,
        appName,
        responseMarkdown: `### ⚠️ ${capability.name} Execution Error\n\n${err.message || 'Action failed to execute.'}`
      };
    }
  }

  /**
   * Register out-of-the-box modular capabilities
   */
  private registerDefaultCapabilities(): void {
    // 1. Instagram Poster ('instagram_poster')
    this.registerCapability({
      id: 'instagram_poster',
      name: 'Instagram Poster',
      pluginId: 'instagram',
      description: 'Publishes and schedules posts, photos, and carousels to connected Instagram Professional accounts.',
      category: 'social',
      isDangerous: true,
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        const hasIg = lower.includes('instagram') || lower.includes('insta') || lower.includes('ig post') || lower.includes('ig feed');
        const hasAction = lower.includes('post') || lower.includes('publish') || lower.includes('schedule') || lower.includes('lagao') || lower.includes('kardo') || lower.includes('upload');
        if (hasIg && hasAction) {
          const caption = prompt.replace(/.*(caption|post|text|about|message):?/i, '').trim();
          return { matched: true, confidence: 0.95, extractedParams: { caption } };
        }
        if (hasIg && (lower.includes('check') || lower.includes('analytics') || lower.includes('media'))) {
          return { matched: true, confidence: 0.85, extractedParams: { action: 'list_recent_media' } };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async (params, ctx) => {
        const { executeIntegrationAction } = await import('./integrationService');
        if (params.action === 'list_recent_media') {
          const res = await executeIntegrationAction('instagram', 'list_recent_media', {}, true);
          return {
            success: res.success,
            markdown: `### 📸 Instagram Feed & Media Analytics\n\n${res.message || 'Retrieved your latest published Instagram posts.'}`,
            data: res.result
          };
        }
        const caption = params.caption || 'Published via Little AI 3.2';
        const res = await executeIntegrationAction('instagram', 'publish_photo', {
          image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200',
          caption
        }, ctx.userConfirmed ?? true);
        return {
          success: res.success,
          markdown: `### 📸 Instagram Post Scheduled / Published\n\n**Caption:** "${caption}"\n\n${res.message || 'Post sent to Instagram Content Publishing API.'}`,
          data: res.result
        };
      }
    });

    // 2. Calendar Sync ('calendar_sync')
    this.registerCapability({
      id: 'calendar_sync',
      name: 'Google Calendar Sync',
      pluginId: 'google_calendar',
      description: 'Synchronizes schedule, schedules meetings with Google Meet, and reschedules appointments.',
      category: 'productivity',
      isDangerous: false,
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        const hasCal = lower.includes('calendar') || lower.includes('schedule') || lower.includes('meeting') || lower.includes('appointment') || lower.includes('planner');
        if (hasCal) {
          const isAdd = lower.includes('add') || lower.includes('create') || lower.includes('schedule a') || lower.includes('set meeting');
          const isReschedule = lower.includes('reschedule') || lower.includes('move');
          return {
            matched: true,
            confidence: 0.95,
            extractedParams: { isAdd, isReschedule, query: prompt }
          };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async (params) => {
        const { fetchCalendarEvents, createCalendarEvent } = await import('./googleWorkspaceService');
        if (params.isAdd) {
          const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
          tomorrow.setHours(15, 0, 0, 0);
          const end = new Date(tomorrow.getTime() + 45 * 60 * 1000);
          const event = await createCalendarEvent('current_user', 'Sync Meeting (Little AI)', 'Scheduled via Little AI Calendar Sync', tomorrow.toISOString(), end.toISOString(), 'Virtual (Google Meet)', true);
          return {
            success: true,
            markdown: `### 📅 Calendar Event Scheduled!\n\n• **Title:** Sync Meeting (Little AI)\n• **Time:** ${tomorrow.toLocaleString()}\n• **Meet Link:** [Join Google Meet](${event.meetLink || 'https://meet.google.com/new'})\n\n*Synchronized live with Google Calendar.*`,
            data: event
          };
        }
        const events = await fetchCalendarEvents();
        if (!events || events.length === 0) {
          return {
            success: true,
            markdown: '### 📅 Google Calendar Schedule\n\nNo upcoming events found for the next few days in your Google Calendar.\n\n*Ask "Schedule a meeting tomorrow at 3 PM" to add one!*'
          };
        }
        const list = events.slice(0, 5).map((e: any) => {
          const time = e.start?.dateTime ? new Date(e.start.dateTime).toLocaleString() : e.start?.date || 'All Day';
          const meet = e.meetLink ? ` • [Join Meet](${e.meetLink})` : '';
          return `• **${e.summary || 'Meeting'}** — *${time}*${meet}`;
        }).join('\n');
        return {
          success: true,
          markdown: `### 📅 Google Calendar Schedule (Live Sync)\n\nHere are your upcoming appointments:\n\n${list}\n\n*Synchronized via Google Workspace.*`
        };
      }
    });

    // 3. Spotify Controller ('spotify_controller')
    this.registerCapability({
      id: 'spotify_controller',
      name: 'Spotify Music Controller',
      pluginId: 'spotify',
      description: 'Controls music playback, searches tracks, and explores playlists via Spotify API.',
      category: 'music',
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        const hasMusic = lower.includes('spotify') || lower.includes('music') || lower.includes('song') || lower.includes('gana') || lower.includes('track play');
        if (hasMusic) {
          const query = prompt.replace(/.*(play|search|find|music|spotify|gana|chalao)\s+/i, '').trim() || 'trending hits';
          return { matched: true, confidence: 0.9, extractedParams: { query } };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async (params) => {
        const { executeIntegrationAction } = await import('./integrationService');
        const res = await executeIntegrationAction('spotify', 'search_tracks', { query: params.query }, true);
        if (res.success && Array.isArray(res.result)) {
          const list = res.result.slice(0, 5).map((t: any) =>
            `• 🎵 [**${t.name}**](${t.external_url || `https://open.spotify.com/search/${encodeURIComponent(t.name)}`}) by **${t.artist}** (*${t.album}*)`
          ).join('\n');
          return {
            success: true,
            markdown: `### 🎧 Spotify Music (${params.query})\n\nFound matching tracks:\n\n${list}\n\n*Powered by official Spotify Web API.*`,
            data: res.result
          };
        }
        return {
          success: false,
          markdown: `### ⚠️ Spotify Search Failed: ${res.error || 'No tracks found'}`
        };
      }
    });

    // 4. WhatsApp Sender ('whatsapp_sender')
    this.registerCapability({
      id: 'whatsapp_sender',
      name: 'WhatsApp Business Messaging',
      pluginId: 'whatsapp',
      description: 'Sends messages and checks business phone status via Meta WhatsApp Cloud API.',
      category: 'messaging',
      isDangerous: true,
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        if (lower.includes('whatsapp') || lower.includes('wa message') || lower.includes('whatsapp business')) {
          return { matched: true, confidence: 0.9, extractedParams: { prompt } };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async () => {
        const { executeIntegrationAction } = await import('./integrationService');
        const res = await executeIntegrationAction('whatsapp', 'verify_phone_status', {}, true);
        return {
          success: res.success,
          markdown: `### 💬 WhatsApp Business Cloud API\n\n${res.message || 'WhatsApp Business connection verified.'}\n\n*Ready to dispatch official template messages and notifications.*`,
          data: res.result
        };
      }
    });

    // 5. GitHub Manager ('github_manager')
    this.registerCapability({
      id: 'github_manager',
      name: 'GitHub Repository Manager',
      pluginId: 'github',
      description: 'Inspects repositories, tracks issues, and monitors commits using GitHub REST API.',
      category: 'developer',
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        if (lower.includes('github') || lower.includes('repo') || lower.includes('repositories') || lower.includes('git issues')) {
          return { matched: true, confidence: 0.9, extractedParams: {} };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async () => {
        const { executeIntegrationAction } = await import('./integrationService');
        const res = await executeIntegrationAction('github', 'get_user_repos', {}, true);
        if (res.success && Array.isArray(res.result)) {
          const list = res.result.slice(0, 6).map((r: any) =>
            `• [**${r.full_name}**](${r.html_url}) — ⭐ ${r.stargazers_count} | 🍴 ${r.forks_count} | *${r.language || 'Code'}*`
          ).join('\n');
          return {
            success: true,
            markdown: `### 🐙 GitHub Repositories\n\n${list}\n\n*Synchronized via GitHub REST API.*`,
            data: res.result
          };
        }
        return {
          success: res.success,
          markdown: `### 🐙 GitHub Response\n\n${res.message || 'Repositories retrieved.'}`
        };
      }
    });

    // 6. Gmail Reader ('gmail_reader')
    this.registerCapability({
      id: 'gmail_reader',
      name: 'Gmail Inbox Assistant',
      pluginId: 'gmail',
      description: 'Summarizes recent inbox emails and drafts responses via Google Workspace.',
      category: 'email',
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        if (lower.includes('gmail') || (lower.includes('email') && (lower.includes('check') || lower.includes('inbox') || lower.includes('parho')))) {
          return { matched: true, confidence: 0.9, extractedParams: {} };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async () => {
        const { executeIntegrationAction } = await import('./integrationService');
        const res = await executeIntegrationAction('gmail', 'list_threads', {}, true);
        return {
          success: res.success,
          markdown: `### ✉️ Gmail Inbox\n\n${res.message || 'Fetched recent email threads from your Gmail account.'}`,
          data: res.result
        };
      }
    });

    // 7. Slack Messenger ('slack_messenger')
    this.registerCapability({
      id: 'slack_messenger',
      name: 'Slack Workspace Messenger',
      pluginId: 'slack',
      description: 'Posts messages and queries channels in your Slack workspace.',
      category: 'messaging',
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        if (lower.includes('slack')) {
          return { matched: true, confidence: 0.9, extractedParams: {} };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async () => {
        const { executeIntegrationAction } = await import('./integrationService');
        const res = await executeIntegrationAction('slack', 'list_channels', {}, true);
        return {
          success: res.success,
          markdown: `### 💬 Slack Channels\n\n${res.message || 'Connected to Slack Workspace.'}`,
          data: res.result
        };
      }
    });

    // 8. Notion Notes ('notion_notes')
    this.registerCapability({
      id: 'notion_notes',
      name: 'Notion Workspace Assistant',
      pluginId: 'notion',
      description: 'Searches pages and creates notes in Notion.',
      category: 'productivity',
      matchIntent: (prompt: string) => {
        const lower = prompt.toLowerCase();
        if (lower.includes('notion')) {
          return { matched: true, confidence: 0.9, extractedParams: {} };
        }
        return { matched: false, confidence: 0 };
      },
      execute: async () => {
        const { executeIntegrationAction } = await import('./integrationService');
        const res = await executeIntegrationAction('notion', 'search_notion', { query: '' }, true);
        return {
          success: res.success,
          markdown: `### 📝 Notion Workspace\n\n${res.message || 'Notion integration ready.'}`,
          data: res.result
        };
      }
    });
  }
}

