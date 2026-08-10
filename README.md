# MMM-iCloudCalendar

A simple MagicMirror module that syncs private iCloud calendars to local .ics files via CalDAV. It has **NO** UI - it just writes the .ics file(s) and notifies the default calendar module.

## Installation

```bash
cd ~/MagicMirror/modules
git clone https://github.com/BananaOverflow/MMM-iCloudCalendar
cd MMM-iCloudCalendar
npm install
```

## Update

```bash
cd ~/MagicMirror/modules/MMM-iCloudCalendar
git pull
npm install
```

## Create app-specific password

Never use your real Apple ID password. Create an app-specific password instead:
1. Go to [appleid.apple.com](https://appleid.apple.com) and sign in
2. Under "Sign-In & Security", select "App-Specific Passwords"
3. Click the "+" symbol and give it a name, e.g. `MagicMirror`
4. Copy the generated password

You can revoke it at any time from the same page without affecting your main password.

## Configuration

Add the module to `config.js`:
```javascript
{
    module: "MMM-iCloudCalendar",
    config: {
        username: "your@mail-address.com",
        password: "xxxx-xxxx-xxxx-xxxx",
        fetchInterval: 30 * 60 * 1000,
        maxPastDays: 30,
        maxFutureDays: 30,
        calendars: [
            {
                calendarName: "Private",
                filePath: "calendars/private.ics",
                calendarUrl: "http://localhost:8080/modules/MMM-iCloudCalendar/calendars/private.ics",
                broadcastUpdate: true
            },
            {
                calendarName: "Work",
                filePath: "calendars/work.ics",
                calendarUrl: "http://localhost:8080/modules/MMM-iCloudCalendar/calendars/work.ics",
                broadcastUpdate: true
            }
        ],
        debug: false
    }
}
```

### Options

| Option | Default | Description |
| --- | --- | --- |
| `username` | `""` | Apple account email address |
| `password` | `""` | App-specific password |
| `fetchInterval` | `30 * 60 * 1000` (30 min) | How often to sync with iCloud in ms |
| `maxPastDays` | `30` | Don't sync events older than this many days (`null` = no limit) |
| `maxFutureDays` | `30` | Don't sync events further than this many days ahead (`null` = no limit) |
| `calendars` | `[]` | List of calendars to sync (see below) |
| `debug` | `false` | Activate debug mode for additional logs |

### Calendar options

| Option | Default | Description |
| --- | --- | --- |
| `calendarName` | `""` | iCloud display name of the calendar. If you're unsure about the name, check the log. You should see something like `[MMM-iCloudCalendar] Found calendars: [Work, Family, Private]`. Requires `username`/`password` to be set first |
| `filePath` | `""` | Path to write the `.ics` file |
| `calendarUrl` | `""` | Url of this calendar's `.ics` file as configured in the default `calendar` module. Used to tell that module when to reread the file |
| `broadcastUpdate` | `true` | Whether to notify the `calendar` module after syncing |

## Displaying calendar

If you want to display the calendar, you need to use the default `calendar` module or any other 3rd party module.

### Default calendar module

Add the default `calendar` module pointing at the same file(s):
```javascript
{
    module: "calendar",
    config: {
        broadcastPastEvents: true,
        maximumEntries: 100,
        calendars: [
            {
                name: "private",
                url: "http://localhost:8080/modules/MMM-iCloudCalendar/calendars/private.ics"
            },
            {
                name: "work",
                url: "http://localhost:8080/modules/MMM-iCloudCalendar/calendars/work.ics"
            }
        ]
    }
}
```

### MMM-CalendarExt3

This also works with [MMM-CalendarExt3](https://github.com/MMRIZE/MMM-CalendarExt3)
```javascript
{
    module: "MMM-CalendarExt3",
    position: "top_right",
    config: {
        calendarSet: ["private", "work"]
    }
}
```

## Troubleshooting

- **Calendar not found**: `calendarName` has to match the display name exactly, including capitalization. Check the log for a line like `[MMM-iCloudCalendar] Found calendars: [Work, Family, Private]` to see the exact names.
- **Using HTTPS**: `calendarUrl` and the `calendar` module's `url` both need your MagicMirror's full domain name, not `localhost`. The certificate isn't valid for `localhost`. 
Example: `https://magicmirror.example.com:8080/modules/MMM-iCloudCalendar/calendars/private.ics`
- **Still stuck?** Set `debug: true` in the config to enable additional logging.

## License

MIT Licensed, see [LICENSE](LICENSE).