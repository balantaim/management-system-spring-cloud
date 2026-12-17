package com.martinatanasov.management.system.image;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ImageConvertDto(
        @NotNull
        @Size(min = 3, max = 4)
        @JsonProperty("imageFormat") ImageFormat imageFormat,
        @NotNull
        @Max(value = 255)
        @JsonProperty("imageId") String imageId) {

}
