package com.example.discord.permission;

public final class Permissions {
    public static final long VIEW_CHANNEL          = 1L << 0;
    public static final long SEND_MESSAGES         = 1L << 1;
    public static final long ATTACH_FILES          = 1L << 2;
    public static final long MANAGE_MESSAGES       = 1L << 3;
    public static final long CREATE_INSTANT_INVITE = 1L << 4;
    public static final long KICK_MEMBERS          = 1L << 5;
    public static final long BAN_MEMBERS           = 1L << 6;
    public static final long MANAGE_CHANNELS       = 1L << 7;
    public static final long MANAGE_ROLES          = 1L << 8;
    public static final long CONNECT               = 1L << 9;
    public static final long SPEAK                 = 1L << 10;
    public static final long ADMINISTRATOR         = 1L << 11;

    public static final long ALL_PERMISSIONS =
            VIEW_CHANNEL | SEND_MESSAGES | ATTACH_FILES | MANAGE_MESSAGES |
                    CREATE_INSTANT_INVITE | KICK_MEMBERS | BAN_MEMBERS |
                    MANAGE_CHANNELS | MANAGE_ROLES | CONNECT | SPEAK | ADMINISTRATOR;

    // default for everyone
    public static final long DEFAULT_MEMBER_PERMISSIONS =
            VIEW_CHANNEL | SEND_MESSAGES | ATTACH_FILES |
                    CREATE_INSTANT_INVITE | CONNECT | SPEAK;

    //
    public static boolean hasPermission(long currentPerms, long requiredPerm) {
        if ((currentPerms & ADMINISTRATOR) == ADMINISTRATOR) {
            return true;
        }
        return (currentPerms & requiredPerm) == requiredPerm;
    }

    
}
