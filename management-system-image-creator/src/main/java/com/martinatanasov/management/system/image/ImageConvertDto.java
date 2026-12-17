package com.martinatanasov.management.system.image;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ImageConvertDto(
        @NotNull
        @Size(min = 3, max = 4)
        @JsonProperty("imageFormat") ImageFormat imageFormat,
        @NotNull
        @Max(value = 50)
        @Min(value = 36)
        @JsonProperty("imageId") String imageId) {

}
