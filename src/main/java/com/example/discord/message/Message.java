package com.example.discord.message;

import com.example.discord.channel.Channel;
import com.example.discord.user.AppUser;
import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.Instant;

@Entity
@Table(name = "messages", indexes = @Index(name = "idx_messages_channel_id", columnList = "channel_id,id"))
public class Message {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "channel_id", updatable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Channel channel;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", updatable = false)
    private AppUser author;

    @Column(nullable = false, length = 2000)
    private String content;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    private Instant editedAt;

    protected Message() {}

    public Message(Channel channel, AppUser author, String content) {
        this.channel = channel;
        this.author = author;
        this.content = content;
        this.createdAt = Instant.now();
    }

    public void edit(String content) {
        if (!this.content.equals(content)) {
            this.content = content;
            editedAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public Channel getChannel() { return channel; }
    public AppUser getAuthor() { return author; }
    public String getContent() { return content; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getEditedAt() { return editedAt; }
}
