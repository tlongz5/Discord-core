package com.example.discord.channel;

import com.example.discord.channel.dto.ChannelResponse;
import com.example.discord.channel.dto.CreateChannelRequest;
import com.example.discord.channel.dto.UpdateChannelRequest;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerAccessService.Access;
import com.example.discord.server.ServerRepo;
import com.example.discord.server.exception.ServerNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly = true)
public class ChannelService {
    private final ChannelRepo channelRepo;
    private final ServerRepo serverRepo;
    private final ChannelAccessService channelAccess;
    private final ServerAccessService serverAccessService;

    public ChannelService(ChannelRepo channelRepo, ServerRepo serverRepo, ServerAccessService serverAccessService,
                          ChannelAccessService channelAccess) {
        this.channelAccess = channelAccess;
        this.channelRepo = channelRepo;
        this.serverRepo = serverRepo;
        this.serverAccessService = serverAccessService;
    }

    public List<ChannelResponse> getChannels(String username, Long serverId) {
        ChannelAccessService.Rules rules = channelAccess.rules(username, serverId);
        return channelRepo.findByServerIdOrderByPositionAscIdAsc(serverId).stream()
                .filter(c -> Permissions.hasPermission(rules.effective(c.parentId(), c.id()).permissions(),
                        Permissions.VIEW_CHANNEL))
                .toList();
    }

    public ChannelResponse getChannel(String username, Long id) {
        Channel channel = requireChannel(id);
        channelAccess.requireView(username, channel);
        return ChannelResponse.from(channel);
    }

    @Transactional
    public ChannelResponse createChannel(String username, Long serverId, CreateChannelRequest request) {
        Access actor = lockForManagement(username, serverId);
        Long parentId = request.parentId();
        if ((request.type() == ChannelType.CATEGORY) != (parentId == null)) {
            throw new ResponseStatusException(BAD_REQUEST, "Only categories may have no parent");
        }
        if (parentId != null) {
            Channel parent = channelRepo.findByIdAndServerId(parentId, serverId)
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Parent not found"));
            channelAccess.requireView(actor, parent);
            if (parent.getType() != ChannelType.CATEGORY) {
                throw new ResponseStatusException(BAD_REQUEST, "Parent must be a category");
            }
        }
        int position = channelRepo.findFirstByServerIdAndParentIdOrderByPositionDesc(serverId, parentId)
                .map(last -> last.getPosition() + 1).orElse(0);
        Channel channel = new Channel(serverId, parentId, request.name(), request.type(), position);
        return ChannelResponse.from(channelRepo.save(channel));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ChannelResponse renameChannel(String username, Long id, UpdateChannelRequest request) {
        Channel channel = requireManagedChannel(username, id);
        channel.rename(request.name());
        return ChannelResponse.from(channel);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteChannel(String username, Long id) {
        Channel channel = requireManagedChannel(username, id);
        if (channel.getType() == ChannelType.CATEGORY && channelRepo.existsByParentId(id)) {
            throw new ResponseStatusException(CONFLICT, "Category still contains channels");
        }
        channelRepo.delete(channel);
    }

    private Channel requireChannel(Long id) {
        return channelRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Channel not found"));
    }

    private Channel requireManagedChannel(String username, Long id) {
        Long serverId = channelRepo.findServerIdByChannelId(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Channel not found"));
        Access actor = lockForManagement(username, serverId);
        Channel channel = requireChannel(id);
        channelAccess.requireView(actor, channel);
        return channel;
    }

    // Serialize structural changes, including parent deletion and position allocation.
    private Access lockForManagement(String username, Long serverId) {
        serverRepo.findByIdForUpdate(serverId).orElseThrow(ServerNotFoundException::new);
        return serverAccessService.requireManageChannels(username, serverId);
    }
}
