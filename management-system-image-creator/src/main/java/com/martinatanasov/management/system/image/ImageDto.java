package com.martinatanasov.management.system.image;

import com.fasterxml.jackson.annotation.JsonProperty;

record ImageDto(
        @JsonProperty("imageId") String imageId,
        @JsonProperty("remainingTokens") String remainingTokens) {
}
