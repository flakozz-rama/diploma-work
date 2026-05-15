package com.aigympro.backend.rtc.dto;

import java.util.List;

public record IceServerResponse(List<IceServer> iceServers) {
    public record IceServer(List<String> urls, String username, String credential) {
    }
}

