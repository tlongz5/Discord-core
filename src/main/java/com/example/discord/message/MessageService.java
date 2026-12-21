package com.example.discord.message;

import com.example.discord.channel.Channel;
import com.example.discord.channel.ChannelRepo;
import com.example.discord.channel.ChannelType;
import com.example.discord.message.dto.MessageRequest;
import com.example.discord.message.dto.MessageResponse;
import com.example.discord.permission.Permissions;
import com.example.discord.channel.ChannelAccessService;
import com.example.discord.server.ServerAccessService.Access;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.shared.piko.PikoManifest;
import com.example.discord.user.UserRepo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.validation.annotation.Validated;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@Validated
@Transactional(readOnly = true)
public class MessageService {
    private final MessageRepo messages;
    private final ChannelRepo channels;
    private final UserRepo users;
    private final ChannelAccessService access;
    private final PikoManifest pikoManifest;

    public MessageService(MessageRepo messages, ChannelRepo channels, UserRepo users,
                          ChannelAccessService access, PikoManifest pikoManifest) {
        this.messages = messages;
        this.channels = channels;
        this.users = users;
        this.access = access;
        this.pikoManifest = pikoManifest;
    }

    public void requireView(String username, Long channelId) {
        requireTextChannel(username, channelId);
    }

    public List<MessageResponse> history(String username, Long channelId, Long before, int limit) {
        requireTextChannel(username, channelId);
        if (limit < 1 || limit > 100 || (before != null && before <= 0)) {
            throw new ResponseStatusException(BAD_REQUEST, "Expected limit 1–100 and a positive before ID");
        }
        return messages.history(channelId, before, PageRequest.of(0, limit)).stream()
                .map(MessageResponse::from).toList();
    }

    public MessageResponse get(String username, Long channelId, Long id) {
        requireTextChannel(username, channelId);
        return MessageResponse.from(messages.findByChannelIdAndId(channelId, id)
                .orElseThrow(MessageService::missingMessage));
    }

    @Transactional
    public MessageResponse send(String username, Long channelId, @NotNull @Valid MessageRequest request) {
        // Keep the channel alive until the message insert commits.
        Channel channel = channels.findForMessage(channelId).orElseThrow(MessageService::missingChannel);
        Chat chat = requireTextChannel(username, channel);
        chat.actor().require(Permissions.SEND_MESSAGES);
        String content = request.content() == null ? "" : request.content();
        String attachmentUrl = request.attachmentUrl();
        if (attachmentUrl != null) {
            if (!pikoManifest.isValidHttpUrl(attachmentUrl)) {
                throw new ResponseStatusException(BAD_REQUEST, "Invalid attachmentUrl");
            }
            chat.actor().require(Permissions.ATTACH_FILES);
        }
        if (content.isBlank() && attachmentUrl == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Message content or attachmentUrl is required");
        }
        Message message = new Message(chat.channel(), users.getReferenceById(chat.actor().userId()), content, attachmentUrl);
        return MessageResponse.from(messages.save(message));
    }

    @Transactional
    public MessageResponse edit(String username, Long channelId, Long id, @NotNull @Valid MessageRequest request) {
        Access actor = requireTextChannel(username, channelId).actor();
        actor.require(Permissions.SEND_MESSAGES);
        if (request.content() == null || request.content().isBlank()) {
            throw new ResponseStatusException(BAD_REQUEST, "Message content cannot be blank");
        }
        Message message = messages.findForUpdate(channelId, id).orElseThrow(MessageService::missingMessage);
        if (!actor.userId().equals(message.getAuthor().getId())) {
            throw new ServerAccessDeniedException();
        }
        message.edit(request.content());
        return MessageResponse.from(message);
    }

    @Transactional
    public void delete(String username, Long channelId, Long id) {
        Access actor = requireTextChannel(username, channelId).actor();
        Message message = messages.findForUpdate(channelId, id).orElseThrow(MessageService::missingMessage);
        if (!actor.userId().equals(message.getAuthor().getId())) {
            actor.require(Permissions.MANAGE_MESSAGES);
        }
        messages.delete(message);
    }

    private Chat requireTextChannel(String username, Long channelId) {
        return requireTextChannel(username, channels.findById(channelId).orElseThrow(MessageService::missingChannel));
    }

    private Chat requireTextChannel(String username, Channel channel) {
        Access actor = access.requireView(username, channel);
        if (channel.getType() != ChannelType.TEXT && channel.getType() != ChannelType.FORUM) {
            throw new ResponseStatusException(BAD_REQUEST, "Messages require a text or forum channel");
        }
        return new Chat(channel, actor);
    }

    private record Chat(Channel channel, Access actor) {}

    private static ResponseStatusException missingChannel() {
        return new ResponseStatusException(NOT_FOUND, "Channel not found");
    }

    private static ResponseStatusException missingMessage() {
        return new ResponseStatusException(NOT_FOUND, "Message not found");
    }
}
