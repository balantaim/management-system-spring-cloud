package com.martinatanasov.management.system.image;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record ImageGalleryDto(@JsonProperty("images") List<String> images) {

}
