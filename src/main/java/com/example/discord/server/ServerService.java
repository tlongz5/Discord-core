package com.example.discord.server;

import com.example.discord.channel.Channel;
import com.example.discord.channel.ChannelRepo;
import com.example.discord.channel.ChannelType;
import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.dto.ServerResponse;
import com.example.discord.server.dto.UpdateServerRequest;
import com.example.discord.server.invite.ServerInviteRepo;
import com.example.discord.server.member.ServerBanRepo;
import com.example.discord.server.member.ServerMember;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.role.ServerRole;
import com.example.discord.server.role.ServerRoleRepo;
import com.example.discord.shared.piko.PikoManifest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ServerService {

    private final ServerRepo serverRepo;
    private final ServerAccessService serverAccessService;
    private final ServerMemberRepo serverMemberRepo;
    private final ServerBanRepo serverBanRepo;
    private final ServerInviteRepo serverInviteRepo;
    private final ServerRoleRepo serverRoleRepo;
    private final ChannelRepo channelRepo;
    private final PikoManifest pikoManifest;

    public ServerService(
            ServerRepo serverRepo,
            ServerAccessService serverAccessService,
            ServerMemberRepo serverMemberRepo,
            ServerBanRepo serverBanRepo,
            ServerInviteRepo serverInviteRepo,
            ServerRoleRepo serverRoleRepo,
            ChannelRepo channelRepo,
            PikoManifest pikoManifest
    ) {
        this.serverRepo = serverRepo;
        this.serverAccessService = serverAccessService;
        this.serverMemberRepo = serverMemberRepo;
        this.serverBanRepo = serverBanRepo;
        this.serverInviteRepo = serverInviteRepo;
        this.serverRoleRepo = serverRoleRepo;
        this.channelRepo = channelRepo;
        this.pikoManifest = pikoManifest;
    }

    @Transactional
    public ServerResponse createServer(String username, CreateServerRequest request) {
        Long userId = serverAccessService.requireUserId(username);
        if (!pikoManifest.isValidServerIconOrUrl(request.iconUrl())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid iconUrl");
        }

        // create server
        Server server = serverRepo.save(new Server(request.name(), request.iconUrl(), userId));
        Long serverId = server.getId();

        //The owner also joins as member
        ServerRole memberRole = serverRoleRepo.save(ServerRole.defaultMember(serverId));
        serverMemberRepo.save(new ServerMember(serverId, userId, memberRole.getRoleId()));

        // create general channel with text chat + voice
        Channel category = channelRepo.save(new Channel(
                serverId, null, "General", ChannelType.CATEGORY, 0
        ));
        channelRepo.save(new Channel(serverId, category.getId(), "general", ChannelType.TEXT, 0));
        channelRepo.save(new Channel(serverId, category.getId(), "General", ChannelType.VOICE, 1));

        return ServerResponse.from(server);
    }

    public List<ServerResponse> getServers(String username) {
        return serverRepo.findServersByUserId(serverAccessService.requireUserId(username)).stream()
                .map(ServerResponse::from)
                .toList();
    }

    public ServerResponse getServer(String username, Long serverId) {
        return ServerResponse.from(serverAccessService.requireMembership(username, serverId));
    }

    @Transactional
    public ServerResponse updateServer(String username, Long serverId, UpdateServerRequest request) {
        Server server = serverAccessService.requireOwnerForUpdate(username, serverId);
        if (request.getName() != null) {
            server.rename(request.getName());
        }
        if (request.hasIconUrl()) {
            if (!pikoManifest.isValidServerIconOrUrl(request.getIconUrl())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid iconUrl");
            }
            server.changeIcon(request.getIconUrl());
        }
        return ServerResponse.from(server);
    }

    @Transactional
    public void deleteServer(String username, Long serverId) {
        Server server = serverAccessService.requireOwnerForUpdate(username, serverId);
        channelRepo.deleteByServerId(serverId);
        serverMemberRepo.deleteAllMembersInServer(serverId);
        serverBanRepo.deleteForServer(serverId);
        serverInviteRepo.deleteForServer(serverId);
        serverRoleRepo.deleteByServerId(serverId);
        serverRepo.delete(server);
    }
}
